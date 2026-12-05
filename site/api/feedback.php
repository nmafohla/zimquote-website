<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$allowedOrigins = [
    'https://zimquote.co.zw',
    'https://www.zimquote.co.zw',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
    exit;
}

function respond(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function isRateLimited(string $ip): bool {
    $windowSeconds = 600;
    $maxRequests = 6;
    $path = sys_get_temp_dir() . '/zimquote_feedback_rl_' . sha1($ip) . '.json';
    $now = time();
    $timestamps = [];

    if (is_file($path)) {
        $raw = @file_get_contents($path);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $timestamps = array_values(array_filter(
                $decoded,
                static fn($ts): bool => is_int($ts) && ($now - $ts) < $windowSeconds
            ));
        }
    }

    if (count($timestamps) >= $maxRequests) {
        return true;
    }

    $timestamps[] = $now;
    @file_put_contents($path, json_encode($timestamps), LOCK_EX);
    return false;
}

function sanitizeHeaderValue(string $value): string {
    return str_replace(["\r", "\n"], '', trim($value));
}

function resolveStorageFile(): string {
    $homeParent = dirname(__DIR__, 2);
    $preferredDir = $homeParent . '/zimquote_feedback';
    if (!is_dir($preferredDir)) {
        @mkdir($preferredDir, 0750, true);
    }
    if (is_dir($preferredDir) && is_writable($preferredDir)) {
        return $preferredDir . '/feedback.jsonl';
    }
    return sys_get_temp_dir() . '/zimquote_feedback.jsonl';
}

function hasMonthlyEntry(string $storageFile, string $normalizedEmail, string $drawMonth): bool {
    if (!is_file($storageFile)) {
        return false;
    }
    $lines = @file($storageFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return false;
    }
    foreach ($lines as $line) {
        $row = json_decode($line, true);
        if (!is_array($row)) {
            continue;
        }
        if (($row['email'] ?? '') === $normalizedEmail && ($row['drawMonth'] ?? '') === $drawMonth) {
            return true;
        }
    }
    return false;
}

$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if (isRateLimited($clientIp)) {
    respond(429, ['ok' => false, 'error' => 'Too many requests. Please wait a few minutes and try again.']);
}

$rawBody = file_get_contents('php://input');
$input = [];
if (is_string($rawBody) && trim($rawBody) !== '') {
    $decoded = json_decode($rawBody, true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}
if ($input === [] && $_POST !== []) {
    $input = $_POST;
}

$honeypot = trim((string) ($input['website'] ?? ''));
if ($honeypot !== '') {
    respond(200, ['ok' => true, 'message' => 'Feedback received.']);
}

$name = trim((string) ($input['name'] ?? ''));
if (strlen($name) < 2 || strlen($name) > 120) {
    respond(400, ['ok' => false, 'error' => 'Please enter your name (at least 2 characters).']);
}

$emailRaw = trim((string) ($input['email'] ?? ''));
if ($emailRaw === '' || strlen($emailRaw) > 160 || filter_var($emailRaw, FILTER_VALIDATE_EMAIL) === false) {
    respond(400, ['ok' => false, 'error' => 'Please enter a valid email address.']);
}
$normalizedEmail = strtolower($emailRaw);

$phone = trim((string) ($input['phone'] ?? ''));
if (strlen($phone) > 40) {
    respond(400, ['ok' => false, 'error' => 'Phone number must be 40 characters or fewer.']);
}

$platform = strtolower(trim((string) ($input['platform'] ?? '')));
if (!in_array($platform, ['ios', 'android'], true)) {
    respond(400, ['ok' => false, 'error' => 'Please select your platform (iOS or Android).']);
}

$feedback = trim((string) ($input['feedback'] ?? ''));
if (strlen($feedback) < 10 || strlen($feedback) > 2000) {
    respond(400, ['ok' => false, 'error' => 'Please share at least 10 characters of feedback (max 2000).']);
}

$termsAccepted = $input['termsAccepted'] ?? false;
$accepted = $termsAccepted === true || $termsAccepted === 'true' || $termsAccepted === 'on' || $termsAccepted === '1';
if (!$accepted) {
    respond(400, ['ok' => false, 'error' => 'Please accept the draw Terms & Conditions to enter.']);
}

$drawMonth = gmdate('Y-m');
$storageFile = resolveStorageFile();
if (hasMonthlyEntry($storageFile, $normalizedEmail, $drawMonth)) {
    respond(409, ['ok' => false, 'error' => 'You have already submitted an entry for this month (1 entry per person per month).']);
}

$correlationId = bin2hex(random_bytes(6));
$record = [
    'id' => $correlationId,
    'app' => 'ZimQuote',
    'drawMonth' => $drawMonth,
    'name' => $name,
    'email' => $normalizedEmail,
    'phone' => $phone,
    'platform' => $platform === 'ios' ? 'iOS' : 'Android',
    'feedback' => $feedback,
    'termsAccepted' => true,
    'createdAt' => gmdate('c'),
    'ipHash' => hash('sha256', $clientIp),
];

$line = json_encode($record, JSON_UNESCAPED_SLASHES) . PHP_EOL;
if (@file_put_contents($storageFile, $line, FILE_APPEND | LOCK_EX) === false) {
    error_log("[zimquote-feedback][$correlationId] Failed writing entry to $storageFile");
    respond(500, ['ok' => false, 'error' => "Could not save your feedback (ref: $correlationId). Please email support@hakili.co.zw."]);
}

$notifyTo = 'support@hakili.co.zw';
$platformLabel = $record['platform'];
$notifySubject = "[ZimQuote Feedback & Promo Draw] $platformLabel — " . sanitizeHeaderValue($name);
$notifyBody = implode("\n", [
    'New ZimQuote App Feedback & Monthly Promo Code Draw Entry:',
    '',
    'App: ZimQuote',
    'Draw Month: ' . $drawMonth,
    'Platform: ' . $platformLabel,
    'Name: ' . $name,
    'Email: ' . $normalizedEmail,
    'Phone / WhatsApp: ' . ($phone !== '' ? $phone : 'Not provided'),
    'Terms Accepted: Yes (1 entry/month; winner contacted on the 2nd day of each month)',
    'Time (UTC): ' . $record['createdAt'],
    'Ref: ' . $correlationId,
    '',
    'Feedback:',
    $feedback,
]);

$notifyHeaders = [
    'From: ZimQuote Feedback <support@zimquote.co.zw>',
    'Reply-To: ' . sanitizeHeaderValue($normalizedEmail),
    'Content-Type: text/plain; charset=UTF-8',
];
if (!@mail($notifyTo, $notifySubject, $notifyBody, implode("\r\n", $notifyHeaders))) {
    error_log("[zimquote-feedback][$correlationId] mail() failed for $notifyTo");
}

respond(200, [
    'ok' => true,
    'id' => $correlationId,
    'drawMonth' => $drawMonth,
    'message' => 'Thank you! Your feedback is in and you are entered into this month\'s draw (winner contacted on the 2nd of next month).',
]);

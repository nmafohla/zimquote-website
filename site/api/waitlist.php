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
    $maxRequests = 8;
    $path = sys_get_temp_dir() . '/zimquote_waitlist_rl_' . sha1($ip) . '.json';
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
    $preferredDir = $homeParent . '/zimquote_waitlist';
    if (!is_dir($preferredDir)) {
        @mkdir($preferredDir, 0750, true);
    }
    if (is_dir($preferredDir) && is_writable($preferredDir)) {
        return $preferredDir . '/waitlist.jsonl';
    }
    return sys_get_temp_dir() . '/zimquote_waitlist.jsonl';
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
    respond(200, ['ok' => true, 'message' => 'Added to the ZimQuote waitlist.']);
}

$contact = trim((string) ($input['contact'] ?? ''));
if ($contact === '' || strlen($contact) > 160) {
    respond(400, ['ok' => false, 'error' => 'Enter a valid email or Zimbabwe WhatsApp number (+263).']);
}

$isEmail = filter_var($contact, FILTER_VALIDATE_EMAIL) !== false;
$normalizedPhone = preg_replace('/[\s()-]/', '', $contact) ?? '';
$isZwPhone = preg_match('/^(\+263|263|0)7\d{8}$/', $normalizedPhone) === 1;

if (!$isEmail && !$isZwPhone) {
    respond(400, ['ok' => false, 'error' => 'Enter a valid email, or a Zimbabwe mobile such as +263 77 123 4567.']);
}

$allowedTrades = [
    'Electrician',
    'Plumber / trades',
    'Solar installer',
    'Salon / tailor',
    'Mechanic',
    'Retail / supplier',
];
$trade = trim((string) ($input['trade'] ?? 'Electrician'));
if (!in_array($trade, $allowedTrades, true)) {
    $trade = 'Electrician';
}

$correlationId = bin2hex(random_bytes(6));
$record = [
    'id' => $correlationId,
    'contact' => $isEmail ? strtolower($contact) : $normalizedPhone,
    'contactRaw' => $contact,
    'type' => $isEmail ? 'email' : 'whatsapp',
    'trade' => $trade,
    'createdAt' => gmdate('c'),
    'ipHash' => hash('sha256', $clientIp),
];

$storageFile = resolveStorageFile();
$line = json_encode($record, JSON_UNESCAPED_SLASHES) . PHP_EOL;
$written = @file_put_contents($storageFile, $line, FILE_APPEND | LOCK_EX);
if ($written === false) {
    error_log("[zimquote-waitlist][$correlationId] Failed writing waitlist entry to $storageFile");
    respond(500, ['ok' => false, 'error' => "Could not save your request (ref: $correlationId). Please email support@zimquote.co.zw."]);
}

$notifyTo = 'waitlist@zimquote.co.zw';
$notifySubject = 'New ZimQuote Waitlist Signup (' . $record['type'] . ')';
$notifyBody = implode("\n", [
    'A new user joined the ZimQuote early access waitlist:',
    '',
    'Contact: ' . $record['contact'],
    'Type: ' . $record['type'],
    'Trade: ' . $record['trade'],
    'Time (UTC): ' . $record['createdAt'],
    'Ref: ' . $correlationId,
]);

$notifyHeaders = [
    'From: ZimQuote Waitlist <waitlist@zimquote.co.zw>',
    'Reply-To: ' . ($isEmail ? sanitizeHeaderValue($record['contact']) : 'support@zimquote.co.zw'),
    'Content-Type: text/plain; charset=UTF-8',
];
$mailSent = @mail($notifyTo, $notifySubject, $notifyBody, implode("\r\n", $notifyHeaders));
if (!$mailSent) {
    error_log("[zimquote-waitlist][$correlationId] mail() failed for admin notification.");
}

if ($isEmail) {
    $userSubject = 'You are on the ZimQuote early access list';
    $userBody = implode("\n", [
        'Hi there,',
        '',
        'Thanks for joining the ZimQuote early access waitlist (' . $trade . ').',
        'We will send your TestFlight / Android APK invite shortly.',
        '',
        'Need help? Reply to this email or write to support@zimquote.co.zw.',
        '',
        '— The ZimQuote Team',
        'https://zimquote.co.zw',
    ]);
    $userHeaders = [
        'From: ZimQuote <support@zimquote.co.zw>',
        'Reply-To: support@zimquote.co.zw',
        'Content-Type: text/plain; charset=UTF-8',
    ];
    @mail($record['contact'], $userSubject, $userBody, implode("\r\n", $userHeaders));
}

respond(200, [
    'ok' => true,
    'id' => $correlationId,
    'contact' => $record['contact'],
    'trade' => $trade,
    'message' => 'You are on the ZimQuote early access list.',
]);

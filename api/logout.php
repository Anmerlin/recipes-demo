<?php
declare(strict_types=1);
require __DIR__ . '/../server/auth.php';
require_method(['POST']);
require_csrf();
$_SESSION = [];
$params = session_get_cookie_params();
setcookie(session_name(), '', [
    'expires' => time() - 42000, 'path' => $params['path'], 'domain' => $params['domain'],
    'secure' => $params['secure'], 'httponly' => true, 'samesite' => 'Lax',
]);
if (!session_destroy()) {
    throw new RuntimeException('Не удалось удалить сессию');
}
send_json(200, ['message' => 'Вы вышли']);

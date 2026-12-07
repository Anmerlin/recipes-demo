<?php
declare(strict_types=1);
require __DIR__ . '/../server/auth.php';
require_method(['POST']);
require_csrf();
$input = read_json_body();
$login = $input['login'] ?? null;
$password = $input['password'] ?? null;
if (!is_string($login) || !is_string($password) || strlen($login) > 32 || strlen($password) > 72 || strpos($password, "\0") !== false) {
    send_error(422, 'Проверьте поля входа');
}
// Простейшая учебная задержка в одной сессии. Это НЕ общая защита от перебора: см. docs/auth.md.
if (($_SESSION['retry_after'] ?? 0) > time()) send_error(429, 'Слишком много попыток. Подождите минуту');
$statement = db()->prepare('SELECT id, password_hash FROM users WHERE login = :login');
$statement->execute(['login' => strtolower(trim($login))]);
$user = $statement->fetch();
// Фиксированный учебный хеш нужен для одинакового вызова password_verify при неизвестном логине.
$dummy = '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi';
$valid = password_verify($password, $user === false ? $dummy : $user['password_hash']);
if ($user === false || !$valid) {
    $_SESSION['failed_logins'] = ($_SESSION['failed_logins'] ?? 0) + 1;
    if ($_SESSION['failed_logins'] >= 5) { $_SESSION['retry_after'] = time() + 60; $_SESSION['failed_logins'] = 0; }
    send_error(401, 'Неверный логин или пароль');
}
if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
    $statement = db()->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
    $statement->execute(['hash' => password_hash($password, PASSWORD_DEFAULT), 'id' => $user['id']]);
}
establish_login((int) $user['id']);
send_json(200, ['user' => current_user(), 'csrfToken' => $_SESSION['csrf']]);

<?php
declare(strict_types=1);
require __DIR__ . '/../server/auth.php';
require_method(['POST']);
require_csrf();
[$values, $errors] = validate_registration(read_json_body());
if ($errors !== []) send_error(422, 'Проверьте данные регистрации', $errors);
$pdo = db();
$statement = $pdo->prepare('SELECT login, email FROM users WHERE login = :login OR email = :email');
$statement->execute(['login' => $values['login'], 'email' => $values['email']]);
foreach ($statement->fetchAll() as $existing) {
    if ($existing['login'] === $values['login']) $errors['login'] = 'Этот логин уже занят';
    if ($existing['email'] === $values['email']) $errors['email'] = 'Этот email уже используется';
}
if ($errors !== []) send_error(422, 'Проверьте данные регистрации', $errors);
$hash = password_hash($values['password'], PASSWORD_DEFAULT);
try {
    $statement = $pdo->prepare('INSERT INTO users (login, name, email, password_hash) VALUES (:login, :name, :email, :hash)');
    $statement->execute(['login' => $values['login'], 'name' => $values['name'], 'email' => $values['email'], 'hash' => $hash]);
} catch (PDOException $error) {
    // UNIQUE остается необходимым: два одновременных запроса могут пройти SELECT.
    if (($error->errorInfo[1] ?? null) === 1062) send_error(409, 'Логин или email уже используется');
    throw $error;
}
send_json(201, ['message' => 'Аккаунт создан. Теперь войдите']);

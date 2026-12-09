# KT03 · API публикаций и товаров

Express 5, Prisma 6 и SQLite. Схема содержит пользователей, публикации, теги и товары из исходного проекта. Для публикации идентификатор владельца называется `authorId`, для товара — `userId`. Сервер заполняет его по проверенному JWT.

## Запуск

Установите Node.js 22.12 или новее. Из каталога `kt03` установите зависимости, подготовьте базу и запустите сервер.

```sh
npm ci
npm run setup
npm start
```

По умолчанию API доступен по адресу `http://localhost:3000/api`. Команда `setup` генерирует Prisma Client, при первом запуске создаёт локальный секрет JWT, открывает базу `prisma/dev.db` и применяет миграции. Её можно запускать повторно. В комплекте есть `.env` для локального запуска и шаблон `.env.example`. Секрет зависит от установки. Порт и путь к БД можно изменить в `.env`. Относительный путь SQLite отсчитывается от каталога `prisma`.

Исправленная версия создаёт новую базу SQLite. Если вы пользовались исходным приложением с MongoDB, его записи и прежние ObjectId автоматически не переносятся.

## Маршруты

| Метод | Путь | Доступ | Результат |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Все | 201, `{ token, user }` |
| POST | `/api/auth/login` | Все | 200, `{ token, user }` |
| GET | `/api/profile` | По токену | 200, свой профиль |
| PATCH | `/api/profile` | По токену | 200, обновлённый профиль |
| GET | `/api/posts`, `/api/products` | Все | 200, массив записей |
| GET | `/api/posts/:id`, `/api/products/:id` | Все | 200, одна запись |
| POST | `/api/posts`, `/api/products` | По токену | 201, новая запись |
| PATCH | `/api/posts/:id`, `/api/products/:id` | Владелец или ADMIN | 200, изменённая запись |
| DELETE | `/api/posts/:id`, `/api/products/:id` | Владелец или ADMIN | 200, сообщение об удалении |
| GET | `/files/:filename` | Все | Содержимое загруженного файла |

JWT действует три дня. Передавайте его в заголовке `Authorization: Bearer <token>`. При регистрации всем назначается роль `USER`. Для локальной проверки прав администратора зарегистрируйте второй аккаунт, откройте `npx prisma studio`, измените его `User.role` на `ADMIN` и сохраните. API проверяет текущую роль из БД.

### Поля запросов

- **Регистрация** требует `name`, `email` и `password`. Для входа нужны `email` и `password`. Email приводится к нижнему регистру. Пароль должен содержать минимум 6 символов и укладываться в 72 байта UTF-8. В БД хранится bcrypt-хэш.
- **Профиль** принимает `name`, `email`, файл аватара или пару `oldPassword` и `password`. Чтобы удалить аватар, отправьте JSON `{"avatar":null}`. В ответе доступны `id`, `name`, `email`, `avatar`, `role`, `createdAt`.
- **Публикация** требует `title`. Дополнительно принимает `content`, `published`, массив названий `tags` и файл. По умолчанию `published` равен `false`. Обе публичные операции GET возвращают публикации с любым значением этого поля. Переданный при PATCH массив тегов заменяет прежний набор. Пустой массив снимает все теги.
- **Товар** требует `title`, `brand`, `size` (число от 1), `price` (число от 0) и `description`. Изображение необязательно.
- **Изображение** передаётся одним файлом в `multipart/form-data`, поле `image`. Для аватара также поддерживается старое имя `avatar`. Максимум 5 МиБ (5 242 880 байт), форматы JPEG, PNG и WebP. Сервер сверяет MIME-тип с сигнатурой файла. В ответе возвращается имя для `/files/:filename`. При замене изображения или удалении записи старый файл удаляется из каталога `files/`. JSON `{"image":null}` снимает изображение с публикации или товара.
- Для **PATCH** нужно передать хотя бы одно изменение. Неизвестные поля, в том числе попытка задать владельца или роль, дают 400.

## Примеры запросов

Команды рассчитаны на Bash, curl и jq. Для примеров загрузки положите рядом файлы `cover.png` и `avatar.jpg`.

```sh
API=http://localhost:3000/api

curl -sS -X POST "$API/auth/register" -H 'Content-Type: application/json' \
  -d '{"name":"Анна","email":"anna@example.com","password":"Demo-pass-42"}'

TOKEN=$(curl -fsS -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"anna@example.com","password":"Demo-pass-42"}' | jq -r .token)
AUTH="Authorization: Bearer $TOKEN"

curl -sS "$API/profile" -H "$AUTH"
curl -sS -X PATCH "$API/profile" -H "$AUTH" \
  -F 'name=Анна Иванова' -F 'email=anna.ivanova@example.com' -F 'image=@avatar.jpg;type=image/jpeg'
curl -sS -X PATCH "$API/profile" -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"oldPassword":"Demo-pass-42","password":"New-pass-57"}'
```

Эти запросы создают публикацию с картинкой, читают её без токена, меняют поля и картинку, затем удаляют запись.

```sh
POST_ID=$(curl -fsS -X POST "$API/posts" -H "$AUTH" \
  -F 'title=Заметка о Prisma' -F 'content=Первая версия' -F 'published=false' \
  -F 'tags=["Prisma","Node.js"]' -F 'image=@cover.png;type=image/png' | jq -r .id)

curl -sS "$API/posts"
curl -sS "$API/posts/$POST_ID"
curl -sS -X PATCH "$API/posts/$POST_ID" -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"published":true,"tags":["Prisma"]}'
curl -sS -X PATCH "$API/posts/$POST_ID" -H "$AUTH" -F 'image=@avatar.jpg;type=image/jpeg'
curl -sS -X DELETE "$API/posts/$POST_ID" -H "$AUTH"
```

Товар можно создать без картинки и затем изменить его цену.

```sh
PRODUCT_ID=$(curl -fsS -X POST "$API/products" -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"title":"Кеды","brand":"Example","size":40,"price":3200,"description":"Белые кеды"}' | jq -r .id)
curl -sS "$API/products/$PRODUCT_ID"
curl -sS -X PATCH "$API/products/$PRODUCT_ID" -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"price":2900}'
```

## Ошибки

Ответ содержит поле `message`. Для ошибок проверки полей сервер добавляет массив `details`.

| Статус | Когда возвращается |
| --- | --- |
| 400 | Неверные поля или ID, занятый email, пустой PATCH, неподходящая картинка, превышение лимита либо отсутствует пара паролей |
| 401 | Неверные данные для входа, отсутствующий, просроченный или недействительный токен |
| 403 | Запись принадлежит другому пользователю либо неверен старый пароль при смене |
| 404 | Запись, файл или маршрут не найдены |

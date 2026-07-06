# Sakila Rental OAuth

Aplicación distribuida para alquilar y devolver películas usando una base tipo Sakila, backend Express, cliente web, MySQL y Docker. Implementa autenticación con Google OAuth, recuperación de cuenta por correo, JWT propio, roles, cierre de sesión con revocación, manejo centralizado de errores y logs en UTC.

## Estudiante

Alegría Valle Adonis Vladimir

## Stack tecnológico

- Backend: Node.js 20, Express, MySQL2, JWT, Google Auth Library.
- Cliente web: React con Vite, CSS y Google Identity Services.
- Base de datos: MySQL 8 con Sakila oficial completa, más tablas propias para OAuth, JWT y recuperación por correo.
- Contenedores: Docker Compose.

## Ejecución con Docker

```bash
cp .env.example .env
docker compose up --build
```

Si ya existía un volumen anterior de MySQL y se necesita recargar la base oficial completa desde los archivos `database/*.sql`, ejecutar:

```bash
docker compose down -v
docker compose up --build
```

Direcciones:

- Backend: http://localhost:3000
- Cliente web React: http://localhost:5173
- Health check: http://localhost:3000/api/health

## Usuarios demo

El modo demo está activo con `ALLOW_DEV_LOGIN=true` para poder probar sin credenciales reales de Google:

- Administrador: `admin@example.com`
- Cliente: `customer@example.com`

En producción debe desactivarse `ALLOW_DEV_LOGIN` y configurarse `GOOGLE_CLIENT_ID`.

## Inicio de sesión por correo

La pantalla principal permite iniciar sesión con correo y contraseña o con el botón de Google. Usuarios disponibles para prueba:

- `user@gmail.com` / `usuario123`
- `customer@example.com` / `cliente123`
- `admin@example.com` / `admin123`

Las contraseñas se almacenan como hash PBKDF2 en `app_user.password_hash`.

## Google OAuth

1. Crear un proyecto en Google Cloud Console.
2. Configurar la pantalla de consentimiento.
3. Crear un OAuth Client ID de aplicación web.
4. Agregar `http://localhost:5173` como origen autorizado.
5. Copiar el valor en `.env` como `GOOGLE_CLIENT_ID`.
6. Reiniciar los contenedores.

## Recuperación por correo

El login incluye recuperación de cuenta con código de 6 dígitos enviado por Gmail. El backend guarda solo el hash del código en `email_recovery_code`, controla vencimiento e intentos máximos y, si el código es correcto, entrega el JWT normal de la aplicación.

Para activarlo:

1. Crear una contraseña de aplicación en Gmail.
2. Configurar `EMAIL_USER` y `EMAIL_APP_PASSWORD` en `.env`.
3. Ajustar `CODE_TTL_MINUTES` y `MAX_VERIFICATION_ATTEMPTS` si se desea cambiar el vencimiento o los intentos.
4. Reiniciar el backend.

## Variables de entorno

El archivo `.env.example` incluye las variables necesarias:

- `MYSQL_ROOT_PASSWORD`
- `MYSQL_DATABASE`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `GOOGLE_CLIENT_ID`
- `JWT_SECRET`
- `JWT_EXPIRATION`
- `FRONTEND_URL`
- `BACKEND_URL`
- `ALLOW_DEV_LOGIN`
- `EMAIL_USER`
- `EMAIL_APP_PASSWORD`
- `CODE_TTL_MINUTES`
- `MAX_VERIFICATION_ATTEMPTS`

El archivo `.env` real no debe publicarse.

## Roles

- `ADMIN`: administra películas, inventario y consulta alquileres.
- `CUSTOMER`: consulta películas, alquila ejemplares, consulta sus alquileres y registra devoluciones.

## Base de datos Sakila

La carpeta `database` incluye la base oficial descargada desde MySQL:

- `001_sakila-schema.sql`: estructura completa de Sakila.
- `002_sakila-data.sql`: datos oficiales de Sakila.
- `003_sakila-app-extensions.sql`: columnas y tablas adicionales de la aplicación.
- `sakila.mwb`: modelo para MySQL Workbench.

La instalación verificada carga 1000 películas, 200 actores, 600 clientes, 4581 inventarios y 16044 alquileres iniciales, además de las tablas `app_user`, `revoked_token` y `email_recovery_code`.

## Flujo de prueba

1. Abrir http://localhost:5173.
2. Entrar como cliente demo.
3. Consultar películas disponibles.
4. Alquilar un ejemplar.
5. Verificar que aparece en "Mis alquileres".
6. Registrar la devolución.
7. Cerrar sesión.
8. Entrar como administrador demo.
9. Crear una película o agregar inventario.
10. Consultar los alquileres registrados.

## Endpoints principales

- `POST /api/auth/google`
- `GET /api/auth/google-client-id`
- `POST /api/auth/login`
- `POST /api/auth/dev-login`
- `POST /api/auth/recovery/request`
- `POST /api/auth/recovery/verify`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/catalog/films`
- `POST /api/rentals`
- `GET /api/rentals/me`
- `POST /api/rentals/:rentalId/return`
- `GET /api/admin/films`
- `POST /api/admin/films`
- `PATCH /api/admin/films/:filmId`
- `POST /api/admin/films/:filmId/inventory`
- `GET /api/admin/rentals`

## Seguridad implementada

- Validación de JWT en rutas protegidas.
- Control por roles en backend.
- Revocación de token mediante `jti`.
- Códigos de recuperación hasheados, con vencimiento e intentos máximos.
- Respuestas de error uniformes.
- Logs con timestamp UTC.
- Transacciones para alquiler y devolución.

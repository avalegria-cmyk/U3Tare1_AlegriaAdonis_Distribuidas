USE sakila;

ALTER TABLE film
  ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1;

ALTER TABLE inventory
  ADD COLUMN status ENUM('AVAILABLE', 'RENTED', 'INACTIVE') NOT NULL DEFAULT 'AVAILABLE';

UPDATE inventory i
SET i.status = 'RENTED'
WHERE EXISTS (
  SELECT 1
  FROM rental r
  WHERE r.inventory_id = i.inventory_id
    AND r.return_date IS NULL
);

CREATE TABLE IF NOT EXISTS app_user (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  google_id VARCHAR(128) NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(180) NULL,
  name VARCHAR(120) NOT NULL,
  role ENUM('ADMIN', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
  customer_id SMALLINT UNSIGNED NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_app_user_customer FOREIGN KEY (customer_id) REFERENCES customer(customer_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revoked_token (
  jti VARCHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reason VARCHAR(80) NOT NULL,
  CONSTRAINT fk_revoked_user FOREIGN KEY (user_id) REFERENCES app_user(user_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_recovery_code (
  recovery_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  email VARCHAR(120) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_recovery_user FOREIGN KEY (user_id) REFERENCES app_user(user_id),
  INDEX idx_recovery_email (email),
  INDEX idx_recovery_user_active (user_id, used_at, expires_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO customer (store_id, first_name, last_name, email, address_id, active, create_date)
SELECT 1, 'Cliente', 'Demo', 'customer@example.com', 1, 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM customer WHERE email = 'customer@example.com'
);

INSERT INTO customer (store_id, first_name, last_name, email, address_id, active, create_date)
SELECT 1, 'Usuario', 'Demo', 'user@gmail.com', 1, 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM customer WHERE email = 'user@gmail.com'
);

INSERT INTO app_user (user_id, email, password_hash, name, role, customer_id, active)
SELECT 1, 'admin@example.com', 'pbkdf2$120000$admin_demo_salt_2026$eabe7760df7cbbbbdacbadd0e1ce59636b61fc01f44facf3940e5247636d2fbf', 'Administrador Demo', 'ADMIN', NULL, 1
WHERE NOT EXISTS (
  SELECT 1 FROM app_user WHERE email = 'admin@example.com'
);

INSERT INTO app_user (user_id, email, password_hash, name, role, customer_id, active)
SELECT 2, 'customer@example.com', 'pbkdf2$120000$customer_demo_salt_2026$837d166f68ca20cceef8e626728aa20388b034c8e7656521c89da041a9a830fe', 'Cliente Demo', 'CUSTOMER', c.customer_id, 1
FROM customer c
WHERE c.email = 'customer@example.com'
  AND NOT EXISTS (
    SELECT 1 FROM app_user WHERE email = 'customer@example.com'
  )
LIMIT 1;

INSERT INTO app_user (user_id, email, password_hash, name, role, customer_id, active)
SELECT 3, 'user@gmail.com', 'pbkdf2$120000$user_demo_salt_2026$efc19f0da544a03db22020a413e7b112898496a21ca26bfad21226651ed4a538', 'Usuario Demo', 'CUSTOMER', c.customer_id, 1
FROM customer c
WHERE c.email = 'user@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM app_user WHERE email = 'user@gmail.com'
  )
LIMIT 1;

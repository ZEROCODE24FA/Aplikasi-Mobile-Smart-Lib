USE smartlib_uns;

CREATE TABLE IF NOT EXISTS saved_books (
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, book_id),
  CONSTRAINT fk_saved_books_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_books_book
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

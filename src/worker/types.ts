// Kiểu chung cho app Hono của Worker.
export interface AuthVariables {
  /** Lấy từ JWT đã verify ở middleware auth, không bao giờ từ body. */
  userId: string;
  email: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: AuthVariables;
}

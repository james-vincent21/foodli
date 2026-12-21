/** A rule a user broke; its message is safe to show them. Kept free of Next imports for the worker. */
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

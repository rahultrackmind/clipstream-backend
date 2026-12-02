//Express's Request type doesn't know about our userId. This file adds it through declaration merging: TypeScript combines our interface with Express's existing one.

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// The export {} turns the file into a module, which is required for declare global to work.
export {};

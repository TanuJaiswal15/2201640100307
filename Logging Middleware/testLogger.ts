import { Log } from "../frontend/src/loggingMiddleware";

Log("backend", "error", "handler", "received string, expected bool")
  .then(res => console.log(res))
  .catch(err => console.error(err));
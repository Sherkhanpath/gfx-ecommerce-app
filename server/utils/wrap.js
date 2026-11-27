// Express 4 does not catch errors from async handlers: forward them to the error handler
export default (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

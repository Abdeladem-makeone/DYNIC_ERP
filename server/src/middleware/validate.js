/**
 * Middleware de validation Zod.
 * Usage : validate(schema) — valide req.body, remplace par les données parsées.
 */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const messages = result.error.issues.map(i => {
      const path = i.path.length ? `${i.path.join('.')}: ` : '';
      return `${path}${i.message}`;
    });
    return res.status(422).json({ error: messages[0], details: messages });
  }
  req.body = result.data;
  next();
};

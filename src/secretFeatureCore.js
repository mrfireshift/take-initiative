// A feature whose victim must not learn who used it: the players see the condition alone, without the feature's name,
// its source and its text, on the map and in the tracker (each client draws its own); the GM keeps them. Read from the
// effect's id: the effects already on the tokens are covered too.
const SECRET_FEATURES = new Set([
  "bardo-collegio-dei-sussurri-parole-di-terrore",
  "bardo-collegio-dei-sussurri-conoscenze-dell-ombra",
]);

export const isSecretFeature = (featureId) => SECRET_FEATURES.has(String(featureId || ""));

export function publicConditionInstance(instance) {
  if (!isSecretFeature(instance?.effectId)) return instance;
  const { displayLabel, sourceName, effectDetail, ...shown } = instance;
  return shown;
}

export function publicConditions(conditions) {
  return Array.isArray(conditions?.instances)
    ? { ...conditions, instances: conditions.instances.map(publicConditionInstance) }
    : conditions;
}

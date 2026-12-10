export function filterBoardEntities(entities, { mode, domain, query, selected }) {
  switch (mode) {
    case "type": return domain ? entities.filter(entity => entity.domain === domain) : entities;
    case "selected": return entities.filter(entity => selected.has(entity.entityId));
    case "id": {
      const needle = query.trim().toLowerCase();
      return entities.filter(entity => entity.entityId.toLowerCase().includes(needle));
    }
    default: return entities;
  }
}

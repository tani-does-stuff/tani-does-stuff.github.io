/* Add map markers (in-game waypoints) to a parsed save. Used by the save worker.
   Each marker: { name, category, x, y, z, color: [r,g,b], icon }. The original file is never changed: the worker writes a copy.
   Two formats: saves before version 52 number markers with a byte (MarkerID); newer ones give each a random
   GUID (markerGuid), remember who placed it, and group markers by CategoryName in the map menu. */
const prop = (type, name, value, children = []) => ({ type, name, propertyTagType: { name: type, children }, value });
const dbl = (name, v) => prop('DoubleProperty', name, v);
/* icons: 661 is the plain map-marker pin, 349 the factory icon (as players use them in real saves) */
export const ICON_DEFAULT = 661, ICON_FACTORY = 349;
function guid() { const a = new Uint32Array(4); crypto.getRandomValues(a); return Array.from(a, v => v | 0) }
function markerStruct(m, id, fmt) {
  const idProp = fmt.guid
    ? { markerGuid: { type: 'StructProperty', name: 'markerGuid', propertyTagType: { name: 'StructProperty', children: [{ name: 'Guid', children: [] }] }, value: guid() } }
    : { MarkerID: prop('ByteProperty', 'MarkerID', { type: 'None', value: id }) };
  return {
    type: 'MapMarker', properties: {
      ...idProp,
      Location: { type: 'StructProperty', name: 'Location', propertyTagType: { name: 'StructProperty', children: [{ name: 'Vector_NetQuantize', children: [] }] },
        value: { type: 'Vector_NetQuantize', properties: { X: dbl('X', m.x), Y: dbl('Y', m.y), Z: dbl('Z', m.z) } } },
      Name: prop('StrProperty', 'Name', m.name),
      CategoryName: prop('StrProperty', 'CategoryName', m.category || ''),
      MapMarkerType: prop('EnumProperty', 'MapMarkerType', { name: 'ERepresentationType', value: 'ERepresentationType::RT_MapMarker' }),
      IconID: prop('IntProperty', 'IconID', m.icon ?? ICON_DEFAULT),
      Color: { type: 'StructProperty', name: 'Color', propertyTagType: { name: 'StructProperty', children: [{ name: 'LinearColor', children: [] }] }, value: { r: m.color[0], g: m.color[1], b: m.color[2], a: 1 } },
      Scale: prop('FloatProperty', 'Scale', 1),
      compassViewDistance: prop('EnumProperty', 'compassViewDistance', { name: 'ECompassViewDistance', value: 'ECompassViewDistance::CVD_Mid' }),
      ...(fmt.guid ? { MarkerPlacedByAccountID: prop('StrProperty', 'MarkerPlacedByAccountID', fmt.account || '') } : {})
    }
  };
}
/* returns how many markers were added */
export function addMarkers(save, markers) {
  let mm = null;
  for (const lvl of Object.values(save.levels)) for (const o of lvl.objects) if (typeof o.typePath === 'string' && /FGMapManager$/.test(o.typePath)) mm = o;
  if (!mm) throw new Error("This save has no map data to add waypoints to.");
  mm.properties = mm.properties || {};
  if (!mm.properties.mMapMarkers) mm.properties.mMapMarkers = {
    type: 'ArrayProperty', name: 'mMapMarkers',
    propertyTagType: { name: 'ArrayProperty', children: [{ name: 'StructProperty', children: [{ name: 'MapMarker', children: [] }] }] },
    structTag: { propertyName: 'mMapMarkers', binarySize: 0, propertyTagType: { name: 'StructProperty', children: [{ name: 'MapMarker', children: [] }] }, propertyType: 'StructProperty', index: 0, subtype: 'MapMarker', structGuid: [0, 0, 0, 0] },
    values: []
  };
  const list = mm.properties.mMapMarkers.values;
  /* which format: copy what the save's own markers use, else go by the save version */
  const first = list[0]?.properties || null;
  const fmt = { guid: first ? !!first.markerGuid : (save.header?.saveVersion ?? 0) >= 52, account: first?.MarkerPlacedByAccountID?.value || '' };
  if (fmt.guid) { for (const m of markers) list.push(markerStruct(m, 0, fmt)); return markers.length }
  /* old format: marker ids are a byte; 255 means "no id". Use the free ones */
  const used = new Set(list.map(v => v.properties?.MarkerID?.value?.value).filter(v => v !== 255));
  let next = 0, added = 0;
  for (const m of markers) {
    while (used.has(next) && next < 255) next++;
    if (next >= 255) break;
    used.add(next); list.push(markerStruct(m, next, fmt)); added++;
  }
  return added;
}

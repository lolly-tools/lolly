function compute(inputs) {
  const people = Array.isArray(inputs.people) ? inputs.people : [];
  const active = people.filter(p => p && (p.city || '').trim());
  const showNight     = inputs.showNight     !== false;
  const showGraticule = inputs.showGraticule !== false;
  const showBorders   = inputs.showBorders   !== false;
  const pinSize       = +inputs.pinSize   || 1;
  const labelSize     = +inputs.labelSize || 1;
  const fontSize      = +inputs.fontSize  || 1;
  const showNameInPin = inputs.showNameInPin === true || inputs.showNameInPin === 'true';
  const liveClock     = inputs.liveClock === true || inputs.liveClock === 'true';
  // Default meeting time = tomorrow 10:00 (local). Computed once here so onInit and
  // onInput share it and the template doesn't need a duplicate (drift-prone) fallback.
  let meetingTime = inputs.meetingTime || '';
  if (!meetingTime) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
    const p = n => String(n).padStart(2, '0');
    meetingTime = `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T10:00`;
  }
  return {
    // Declared input values - used in HTML markup (attribute values are NOT annotated
    // by the shell so {{theme}} and {{layout}} in class="..." are safe)
    eventName:     (inputs.eventName || '').trim() || 'Team Meeting',
    city:          (inputs.city || '').trim(),
    meetingTime,
    liveClock,
    theme:         inputs.theme || 'brand',
    layout:        inputs.layout || 'landscape',
    projection:    inputs.projection || 'geoOrthographic',
    showNight,
    showGraticule,
    showBorders,
    landColor:     (inputs.landColor || '').trim(),
    oceanColor:    (inputs.oceanColor || '').trim(),
    mapZoom:       (inputs.mapZoom || '').trim(),
    pinColor:      (inputs.pinColor || '').trim(),
    pinShape:      inputs.pinShape || 'circle',
    pinSize,
    labelSize,
    showNameInPin,
    fontSize,
    // Extras for JS use in <script> - keys don't match any input ID so the
    // shell's annotateTemplate won't wrap them in <!-- ci:id --> markers.
    _mapZoom:       (inputs.mapZoom || '').trim(),
    _hostCity:      (inputs.city || '').trim(),
    _meetingTime:   meetingTime,
    _liveClock:     liveClock ? 'yes' : 'no',
    _theme:         inputs.theme || 'brand',
    _projection:    inputs.projection || 'geoOrthographic',
    _showNight:     showNight     ? 'yes' : 'no',
    _showGraticule: showGraticule ? 'yes' : 'no',
    _showBorders:   showBorders   ? 'yes' : 'no',
    _landColor:     (inputs.landColor || '').trim(),
    _oceanColor:    (inputs.oceanColor || '').trim(),
    _pinColor:      (inputs.pinColor || '').trim(),
    _pinShape:      inputs.pinShape || 'circle',
    _pinSize:       String(pinSize),
    _labelSize:     String(labelSize),
    _showNameInPin: showNameInPin ? 'yes' : 'no',
    _hideCity:      (inputs.hideCity === true || inputs.hideCity === 'true') ? 'yes' : 'no',
    _fontSize:      String(fontSize),
    // Printed inside a script: no "<" may start a tag or an HTML comment there.
    peopleJson:     JSON.stringify(active).replace(/</g, '\\u003c'),
  };
}

function onInit({ model }) {
  return compute(Object.fromEntries(model.map(i => [i.id, i.value])));
}

function onInput({ model }) {
  return compute(Object.fromEntries(model.map(i => [i.id, i.value])));
}

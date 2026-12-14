// Works out what the template cannot: the initials, and a name size that fits the badge.
function derive(model) {
  // The model is a list of inputs, each with an id and a value.
  var values = Object.fromEntries(model.map((input) => [input.id, input.value]));
  var name = String(values.name || '').trim();
  var words = name.split(/\s+/).filter(Boolean);
  var initials = words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
  var nameSize = Math.max(44, Math.min(84, Math.floor(1500 / Math.max(name.length, 1))));
  return { initials: initials, nameSize: nameSize };
}

function onInit({ model }) {
  return derive(model);
}

function onInput({ model }) {
  return derive(model);
}

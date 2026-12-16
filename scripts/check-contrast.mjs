const themes = {
  claro: {
    surface: '#f7f6ff',
    raised: '#ffffff',
    text: '#0e0d3a',
    soft: '#5a5880',
    action: '#2b2bd9',
    borderField: '#8683ad',
    focus: '#2b2bd9',
    danger: '#c4224b',
    success: '#0f7a53',
    ionic: [
      ['primary', '#2b2bd9', '#ffffff'],
      ['secondary', '#0e0d3a', '#ffffff'],
      ['tertiary', '#1c17a8', '#ffffff'],
      ['success', '#0f7a53', '#ffffff'],
      ['warning', '#ffc93c', '#0e0d3a'],
      ['danger', '#c4224b', '#ffffff'],
      ['medium', '#5a5880', '#ffffff'],
      ['light', '#f7f6ff', '#0e0d3a'],
      ['dark', '#0e0d3a', '#ffffff'],
    ],
  },
  escuro: {
    surface: '#0b0a2e',
    raised: '#14134a',
    text: '#f1f0ff',
    soft: '#b4b2dc',
    action: '#7c7cff',
    borderField: '#6b69b8',
    focus: '#ffc93c',
    danger: '#ff7a95',
    success: '#3ddc97',
    ionic: [
      ['primary', '#7c7cff', '#0e0d3a'],
      ['secondary', '#b4b2dc', '#0e0d3a'],
      ['tertiary', '#9c96ff', '#0e0d3a'],
      ['success', '#3ddc97', '#0e0d3a'],
      ['warning', '#ffc93c', '#0e0d3a'],
      ['danger', '#ff7a95', '#0e0d3a'],
      ['medium', '#b4b2dc', '#0e0d3a'],
      ['light', '#f1f0ff', '#0e0d3a'],
      ['dark', '#0e0d3a', '#f1f0ff'],
    ],
  },
};

function luminance(hex) {
  const [red, green, blue] = hex.match(/[a-f\d]{2}/gi).map((value) => parseInt(value, 16) / 255);
  const linearize = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue);
}

function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

let failures = 0;

for (const [themeName, theme] of Object.entries(themes)) {
  const checks = [
    ['texto/superfície', theme.text, theme.surface, 4.5],
    ['texto/superfície elevada', theme.text, theme.raised, 4.5],
    ['texto suave/superfície', theme.soft, theme.surface, 4.5],
    ['texto suave/superfície elevada', theme.soft, theme.raised, 4.5],
    ['ação/superfície', theme.action, theme.surface, 4.5],
    ['ação/superfície elevada', theme.action, theme.raised, 4.5],
    ['borda de campo/superfície', theme.borderField, theme.surface, 3],
    ['borda de campo/superfície elevada', theme.borderField, theme.raised, 3],
    ['foco/superfície', theme.focus, theme.surface, 3],
    ['foco/superfície elevada', theme.focus, theme.raised, 3],
    ['erro/superfície', theme.danger, theme.surface, 4.5],
    ['erro/superfície elevada', theme.danger, theme.raised, 4.5],
    ['sucesso/superfície', theme.success, theme.surface, 4.5],
    ['sucesso/superfície elevada', theme.success, theme.raised, 4.5],
    ...theme.ionic.map(([name, background, foreground]) => [
      `Ionic ${name}`,
      foreground,
      background,
      4.5,
    ]),
  ];

  console.log(`\nTema ${themeName}`);
  for (const [label, foreground, background, minimum] of checks) {
    const ratio = contrast(foreground, background);
    const passed = ratio >= minimum;
    if (!passed) failures += 1;
    console.log(`${passed ? 'OK' : 'FALHA'} ${label}: ${ratio.toFixed(2)}:1 (mínimo ${minimum}:1)`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} combinação(ões) de contraste abaixo do mínimo.`);
  process.exitCode = 1;
} else {
  console.log('\nTodas as combinações atendem aos mínimos definidos.');
}

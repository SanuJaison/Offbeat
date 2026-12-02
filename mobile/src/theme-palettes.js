const shared = {
  lime: '#D2F87A', onAccent: '#183B2C', white: '#FFFFFF',
  brandSurface: '#183B2C', onBrand: '#FFFFFF', brandMuted: '#C5D3C8',
  brandBorder: '#446750', brandOverlay: '#FFFFFF12',
  photoScrim: '#183B2CBF', photoText: '#FFFFFF',
};

export const palettes = {
  light: {
    ...shared,
    background: '#FFFFFF', surface: '#F7F8F6', ink: '#141814', text: '#242B25',
    muted: '#626B63', subtle: '#F0F2EE', line: '#E1E6DE',
    green: '#38704E', softGreen: '#EAF1E4', orange: '#AD5938', softOrange: '#F8ECE3',
    error: '#A33434', errorBg: '#FCEEEE', canvas: '#F0F3EE',
    primary: '#183B2C', onPrimary: '#FFFFFF', selected: '#183B2C', onSelected: '#FFFFFF',
    screenShadow: '0 0 70px rgba(24,59,44,0.06)',
  },
  dark: {
    ...shared,
    background: '#000000', surface: '#141614', ink: '#F4F7F1', text: '#E1E7DE',
    muted: '#ABB5A9', subtle: '#1D211C', line: '#30382D',
    green: '#9AC795', softGreen: '#1A2A1C', orange: '#E3AD8B', softOrange: '#302016',
    error: '#FFB3AE', errorBg: '#3B171A', canvas: '#0A0C0A',
    primary: '#D2F87A', onPrimary: '#183B2C', selected: '#D2F87A', onSelected: '#183B2C',
    screenShadow: '0 0 70px rgba(0,0,0,0.35)',
  },
};

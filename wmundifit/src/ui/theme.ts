import { useColorScheme } from 'react-native';
export const light = { bg: '#F6F8FA', card: '#FFFFFF', text: '#0F1B2D', sub: '#52606F', primary: '#0A7F6B', danger: '#B3261E', warn: '#8A5A00', line: '#D5DCE3' };
export const dark = { bg: '#0B1117', card: '#151E27', text: '#EAF0F6', sub: '#9AA8B6', primary: '#3DD6B5', danger: '#FF8A80', warn: '#FFC857', line: '#2A3744' };
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
export const LEGAL_FOOTER = 'Este app é para acompanhamento de bem-estar. Não diagnostica nem substitui avaliação médica.';

import { globalStyle } from '@vanilla-extract/css';
import { vars } from './theme.css';

globalStyle('*, *::before, *::after', {
  boxSizing: 'border-box',
  margin: 0,
  padding: 0,
});

globalStyle('html, body', {
  fontFamily: vars.font.body,
  // 기본값(normal ≈ 1.2)은 한글이 빽빽해 보여서 1.5로 (제목은 typography 에서 따로 정함)
  lineHeight: 1.5,
  backgroundColor: vars.color.background,
  color: vars.color.grey900,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
  WebkitTapHighlightColor: 'transparent',
  wordBreak: 'keep-all',
  fontFeatureSettings: '"tnum"',
});

globalStyle('button, input, select, textarea', {
  font: 'inherit',
  color: 'inherit',
});

// 브라우저 기본 버튼 테두리·회색 배경 제거 (각 버튼 스타일이 배경을 따로 정함)
globalStyle('button', {
  border: 'none',
  background: 'none',
});

globalStyle('a', {
  color: 'inherit',
  textDecoration: 'none',
});

globalStyle('ul, ol', {
  listStyle: 'none',
});

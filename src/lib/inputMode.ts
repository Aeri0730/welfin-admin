/**
 * 숫자 칸의 inputMode.
 * 휴대폰에선 숫자 키패드를 띄우고, PC 에선 쓰지 않는다:
 * Windows 크롬·엣지는 inputMode="numeric" 칸에 들어가면 한글 입력기를 영문으로 바꾸고
 * 다른 칸으로 옮겨도 한글로 돌려놓지 않는다 (제품 검색이 자꾸 영어로 쳐지는 원인).
 */
export const numericInputMode: 'numeric' | undefined =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'numeric' : undefined;

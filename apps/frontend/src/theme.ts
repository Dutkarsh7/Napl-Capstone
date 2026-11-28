import type { ThemeConfig } from 'antd';

export const clinicalTheme: ThemeConfig = {
  cssVar: { prefix: 'sp' },
  token: {
    colorPrimary: '#0F766E',
    colorInfo: '#0F766E',
    colorSuccess: '#059669',
    colorWarning: '#B45309',
    colorError: '#B91C1C',
    colorBgLayout: '#F8FAFC',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#E2E8F0',
    colorBorderSecondary: '#E2E8F0',
    colorText: '#0F172A',
    colorTextSecondary: '#475569',
    borderRadius: 6,
    fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontFamilyCode: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  },
  components: {
    Layout: {
      headerBg: '#FFFFFF',
      headerPadding: '0 24px',
      bodyBg: '#F8FAFC',
      footerBg: '#FFFFFF',
    },
    Card: {
      headerFontSize: 15,
    },
    Menu: {
      horizontalItemSelectedColor: '#0F766E',
      itemSelectedColor: '#0F766E',
    },
  },
};

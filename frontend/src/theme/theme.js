import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    primary: { main: '#1976d2' },
  },
  typography: {
    fontSize: 15,
    h4: {
      fontSize: '2rem',
      fontWeight: 700,
    },
    h5: {
      fontSize: '1.6rem',
      fontWeight: 700,
    },
    h6: {
      fontSize: '1.25rem',
      fontWeight: 600,
    },
    subtitle1: {
      fontSize: '1.05rem',
    },
    subtitle2: {
      fontSize: '0.95rem',
    },
    body1: {
      fontSize: '1rem',
    },
    body2: {
      fontSize: '0.9375rem',
    },
    caption: {
      fontSize: '0.84rem',
    },
    button: {
      fontSize: '0.9375rem',
      fontWeight: 600,
    },
  },
  components: {
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontSize: '0.9375rem',
          fontWeight: 700,
        },
        body: {
          fontSize: '0.95rem',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontSize: '0.85rem',
        },
        sizeSmall: {
          fontSize: '0.82rem',
          height: 28,
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          fontSize: '0.95rem',
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.95rem',
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: '0.95rem',
        },
      },
    },
  },
});

export default theme;

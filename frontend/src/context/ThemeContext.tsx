import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../services/api';

interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  text: string;
  card: string;
}

interface ThemeContextType {
  colors: ThemeColors;
  isWinnerTheme: boolean;
  winnerSchool: string | null;
  refreshTheme: () => Promise<void>;
}

const defaultColors: ThemeColors = {
  primary: '#6366f1',
  secondary: '#818cf8',
  background: '#0a0a0a',
  text: '#ffffff',
  card: '#1a1a1a',
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [colors, setColors] = useState<ThemeColors>(defaultColors);
  const [isWinnerTheme, setIsWinnerTheme] = useState(false);
  const [winnerSchool, setWinnerSchool] = useState<string | null>(null);

  useEffect(() => {
    refreshTheme();
  }, []);

  const refreshTheme = async () => {
    try {
      const response = await api.get('/schools/winner');
      if (response.data && response.data.is_monthly_winner) {
        const schoolColors = response.data.colors;
        setColors({
          ...defaultColors,
          primary: schoolColors.primary || defaultColors.primary,
          secondary: schoolColors.secondary || defaultColors.secondary,
        });
        setIsWinnerTheme(true);
        setWinnerSchool(response.data.name);
      } else {
        setColors(defaultColors);
        setIsWinnerTheme(false);
        setWinnerSchool(null);
      }
    } catch (error) {
      // No winner or error, use default theme
      setColors(defaultColors);
      setIsWinnerTheme(false);
      setWinnerSchool(null);
    }
  };

  return (
    <ThemeContext.Provider value={{ colors, isWinnerTheme, winnerSchool, refreshTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

import { useColorScheme as useRNColorScheme } from 'react-native';

/** Always 'light' or 'dark' (React Native 0.83+ can also report 'unspecified'). */
export function useColorScheme(): 'light' | 'dark' {
  return useRNColorScheme() === 'dark' ? 'dark' : 'light';
}

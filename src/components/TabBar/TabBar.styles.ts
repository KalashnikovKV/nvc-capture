import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  list: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    paddingTop: 8,
    flexDirection: 'column',
  },
  pill: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 8,
    padding: 6,
    borderRadius: 22,
  },
  hit: {
    flex: 1,
  },
  tab: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 2,
  },
  icon: {
    width: 20,
    height: 20,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  labelActive: {
    fontWeight: '700',
  },
});

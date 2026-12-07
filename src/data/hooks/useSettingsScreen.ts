import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import {
  disconnectComputer,
  listComputers,
  readInvisibleWalls,
  readSafetySquare,
  writeInvisibleWalls,
  writeSafetySquare,
  type Computer,
} from '@/data';
import { ScreenName, type AppNavigationProp } from '@/navigation/types';
import { t } from '@/res';
import { confirmAction, errorMessage } from '@/utils';

import type { SettingsScreenState } from './types';

export function useSettingsScreen(): SettingsScreenState {
  const navigation = useNavigation<AppNavigationProp>();
  const [safetySquare, setSafetySquare] = useState(true);
  const [invisibleWalls, setInvisibleWalls] = useState(true);
  const [computers, setComputers] = useState<Computer[] | null>(null);
  const [computersError, setComputersError] = useState<string | null>(null);
  const [isLoadingComputers, setIsLoadingComputers] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<number | null>(null);

  useEffect(() => {
    void readSafetySquare().then(setSafetySquare);
    void readInvisibleWalls().then(setInvisibleWalls);
  }, []);

  const loadComputers = useCallback(async () => {
    setIsLoadingComputers(true);
    try {
      setComputers(await listComputers());
      setComputersError(null);
    } catch (error) {
      setComputersError(errorMessage(error, t('settings.computersFailed')));
    } finally {
      setIsLoadingComputers(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadComputers();
    }, [loadComputers]),
  );

  const handleSafetySquareChange = (enabled: boolean) => {
    setSafetySquare(enabled);
    void writeSafetySquare(enabled).catch(() => {
      // Not saved: show the setting the next capture will really use.
      setSafetySquare(!enabled);
    });
  };

  const handleInvisibleWallsChange = (enabled: boolean) => {
    setInvisibleWalls(enabled);
    void writeInvisibleWalls(enabled).catch(() => {
      // Not saved: show the setting the next capture will really use.
      setInvisibleWalls(!enabled);
    });
  };

  const handleDisconnect = (computer: Computer) => {
    const browser = computer.browser ?? t('settings.unknownBrowser');
    confirmAction({
      title: t('settings.disconnectTitle', { browser }),
      message: t('settings.disconnectMessage'),
      confirmLabel: t('settings.disconnect'),
      destructive: true,
      onConfirm: () => {
        setDisconnectingId(computer.id);
        void disconnectComputer(computer.id)
          .then(loadComputers)
          .catch((error: unknown) => {
            Alert.alert(t('common.error'), errorMessage(error, t('settings.computersFailed')));
          })
          .finally(() => setDisconnectingId(null));
      },
    });
  };

  return {
    safetySquare,
    invisibleWalls,
    computers,
    computersError,
    isLoadingComputers,
    disconnectingId,
    loadComputers,
    handleSafetySquareChange,
    handleInvisibleWallsChange,
    handleDisconnect,
    openConnect: () => navigation.navigate(ScreenName.Connect),
    openPrivacy: () => navigation.navigate(ScreenName.Privacy),
  };
}

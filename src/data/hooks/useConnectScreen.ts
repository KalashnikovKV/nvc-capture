import type { BarcodeScanningResult } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import { useRef, useState } from 'react';

import {
  approvePairing,
  inspectPairing,
  isPairingQr,
  readPairingCode,
  serviceHost,
  type PairingKey,
  type PairingRequest,
} from '@/data';
import type { AppNavigationProp } from '@/navigation/types';
import { RESCAN_PAUSE_MS, t } from '@/res';
import { errorMessage } from '@/utils';

import { ConnectStep, type ConnectScreenState } from './types';

/**
 * Use on a computer: scan the QR code on the computer's sign-in page (or type the code under it),
 * see which browser asks, and approve. Nothing is approved without the last tap.
 */
export function useConnectScreen(): ConnectScreenState {
  const navigation = useNavigation<AppNavigationProp>();
  const [step, setStep] = useState<ConnectStep>(ConnectStep.Scan);
  const [code, setCode] = useState('');
  const [pairingKey, setPairingKey] = useState<PairingKey | null>(null);
  const [request, setRequest] = useState<PairingRequest | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The camera keeps seeing the same QR code: after a failed check, ignore it for a moment.
  const lastFailedScan = useRef<{ data: string; at: number } | null>(null);
  // The camera reports a code several times a second, before isBusy reaches the screen: one check
  // at a time. After a code is found it stays set, so late reports of it are ignored.
  const isCheckingRef = useRef(false);

  const checkPairing = async (key: PairingKey) => {
    if (isCheckingRef.current) {
      return;
    }
    isCheckingRef.current = true;
    setIsBusy(true);
    setError(null);
    try {
      const found = await inspectPairing(key);
      setPairingKey(key);
      setRequest(found);
      setStep(ConnectStep.Confirm);
    } catch (checkError) {
      isCheckingRef.current = false;
      setError(errorMessage(checkError, t('common.error')));
      if ('qr' in key) {
        lastFailedScan.current = { data: key.qr, at: Date.now() };
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleQrScanned = ({ data }: BarcodeScanningResult) => {
    if (isCheckingRef.current || step !== ConnectStep.Scan) {
      return;
    }
    const failed = lastFailedScan.current;
    if (failed && failed.data === data && Date.now() - failed.at < RESCAN_PAUSE_MS) {
      return;
    }
    if (!isPairingQr(data)) {
      lastFailedScan.current = { data, at: Date.now() };
      setError(t('connect.notOurQr'));
      return;
    }
    void checkPairing({ qr: data.trim() });
  };

  const handleCodeChange = (text: string) => {
    setCode(text.toUpperCase());
    setError(null);
  };

  const handleCodeSubmit = () => {
    const normalized = readPairingCode(code);
    if (!normalized) {
      setError(t('connect.codeInvalid'));
      return;
    }
    void checkPairing({ code: normalized });
  };

  const handleApprove = async () => {
    if (!pairingKey) {
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await approvePairing(pairingKey);
      setStep(ConnectStep.Done);
    } catch (approveError) {
      setError(errorMessage(approveError, t('common.error')));
    } finally {
      setIsBusy(false);
    }
  };

  const goToStep = (next: ConnectStep) => {
    setError(null);
    setStep(next);
  };

  return {
    step,
    code,
    request,
    isBusy,
    error,
    serviceHost: serviceHost(),
    handleQrScanned,
    handleCodeChange,
    handleCodeSubmit,
    handleApprove,
    goToStep,
    close: () => navigation.goBack(),
  };
}

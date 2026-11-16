import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ButtonVariant } from '@/components';
import { ConnectStep, useConnectScreen, useTheme } from '@/data/hooks';
import { t } from '@/res';
import { formatAgo } from '@/utils';

import { styles } from './ConnectScreen.styles';
import { QrScanner } from './QrScanner';

const TITLE_KEY = {
  [ConnectStep.Scan]: 'connect.title',
  [ConnectStep.Code]: 'connect.title',
  [ConnectStep.Confirm]: 'connect.confirmTitle',
  [ConnectStep.Done]: 'connect.doneTitle',
} as const;

/** The Use on a computer modal: QR code or typed code, the computer that asks, and the approval. */
export function ConnectScreen() {
  const connect = useConnectScreen();
  const theme = useTheme();
  const { step, request, isBusy, error } = connect;
  const isEnteringKey = step === ConnectStep.Scan || step === ConnectStep.Code;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          {t(TITLE_KEY[step])}
        </Text>
        <Button
          label={t('common.close')}
          variant={ButtonVariant.Text}
          color={theme.textSecondary}
          hitSlop={8}
          onPress={connect.close}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {isEnteringKey ? (
            <Text style={[styles.lead, { color: theme.text }]}>
              {connect.serviceHost
                ? t('connect.step', { host: connect.serviceHost })
                : t('connect.stepNoHost')}
            </Text>
          ) : null}

          {step === ConnectStep.Scan ? (
            <QrScanner
              isChecking={isBusy}
              onScanned={connect.handleQrScanned}
              textColor={theme.textSecondary}
            />
          ) : null}

          {step === ConnectStep.Code ? (
            <View style={styles.codeBlock}>
              <Text nativeID="pairing-code-label" style={[styles.label, { color: theme.text }]}>
                {t('connect.codeLabel')}
              </Text>
              <TextInput
                accessibilityLabel={t('connect.codeLabel')}
                accessibilityLabelledBy="pairing-code-label"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect={false}
                autoFocus
                maxLength={11}
                onChangeText={connect.handleCodeChange}
                onSubmitEditing={connect.handleCodeSubmit}
                placeholder={t('connect.codePlaceholder')}
                placeholderTextColor={theme.textSecondary}
                returnKeyType="go"
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    borderColor: error ? theme.danger : theme.textSecondary,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}
                value={connect.code}
              />
              <Button
                label={isBusy ? t('connect.checking') : t('connect.continue')}
                disabled={isBusy}
                onPress={connect.handleCodeSubmit}
              />
            </View>
          ) : null}

          {step === ConnectStep.Confirm && request ? (
            <View style={styles.confirm}>
              <View style={[styles.requestCard, { backgroundColor: theme.backgroundElement }]}>
                <Text style={[styles.browser, { color: theme.text }]}>{request.browser}</Text>
                <Text style={[styles.asked, { color: theme.textSecondary }]}>
                  {t('connect.asked', { ago: formatAgo(request.requested_at) })}
                </Text>
              </View>
              <Text style={[styles.warning, { color: theme.text }]}>
                {t('connect.confirmWarning')}
              </Text>
              <Button
                label={isBusy ? t('connect.approving') : t('connect.approve')}
                disabled={isBusy}
                onPress={() => void connect.handleApprove()}
              />
              <Button
                label={t('common.cancel')}
                variant={ButtonVariant.Text}
                onPress={connect.close}
              />
            </View>
          ) : null}

          {step === ConnectStep.Done ? (
            <View style={styles.confirm}>
              <Text style={[styles.lead, { color: theme.text }]}>
                {t('connect.doneBody', {
                  browser: request?.browser ?? t('settings.unknownBrowser'),
                })}
              </Text>
              <Button label={t('common.done')} onPress={connect.close} />
            </View>
          ) : null}

          {error ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.error, { color: theme.danger }]}>
              {error}
            </Text>
          ) : null}

          {step === ConnectStep.Scan ? (
            <Button
              label={t('connect.enterCode')}
              variant={ButtonVariant.Text}
              onPress={() => connect.goToStep(ConnectStep.Code)}
            />
          ) : null}
          {step === ConnectStep.Code ? (
            <Button
              label={t('connect.scanInstead')}
              variant={ButtonVariant.Text}
              onPress={() => connect.goToStep(ConnectStep.Scan)}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

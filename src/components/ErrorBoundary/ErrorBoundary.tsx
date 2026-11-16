import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { t } from '@/res';

import { Button } from '../Button';
import { styles } from './ErrorBoundary.styles';
import type { ErrorBoundaryProps, ErrorBoundaryState } from './ErrorBoundary.types';

/** Catches a render error anywhere below and offers to try again instead of a blank app. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // The stack goes to the console only in development; release builds log the fact alone.
    if (__DEV__) {
      console.error('Unhandled UI error', error, info.componentStack);
    } else {
      console.error('Unhandled UI error');
    }
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <Text style={styles.title}>{t('errorBoundary.title')}</Text>
        <Text style={styles.message}>
          {__DEV__ ? this.state.error.message : t('errorBoundary.message')}
        </Text>
        <Button label={t('common.retry')} onPress={this.handleRetry} />
      </View>
    );
  }
}

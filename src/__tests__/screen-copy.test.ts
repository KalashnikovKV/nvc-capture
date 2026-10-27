import { t, localizePreflightMessage } from '@/i18n';

describe('phone screen copy', () => {
  it('uses the wireframe labels for scan, maps, and results', () => {
    expect(t('capture.title')).toBe('Сканирование');
    expect(t('tabs.scan')).toBe('Сканировать');
    expect(t('tabs.captures')).toBe('Мои карты');
    expect(t('tabs.settings')).toBe('Настройки');
    expect(t('captures.emptyTitle')).toBe('Пока нет карт');
    expect(t('captures.emptyHint')).toBe(
      'Перейдите на вкладку «Сканировать», снимите участок и вернитесь сюда.',
    );
    expect(t('captures.mapTitle')).toBe('Карта');
    expect(t('captures.ready')).toBe('Готова');
    expect(t('captures.send')).toBe('Отправить');
    expect(t('captures.delete')).toBe('Удалить');
    expect(t('captures.openBrowser')).toBe('Открыть в браузере');
    expect(t('result.successTitle')).toBe('Карта готова');
    expect(t('result.warnTitle')).toBe('Лучше переснять');
    expect(t('result.warnSubtitle')).toBe('Запись не годится для сборки карты.');
    expect(t('result.send')).toBe('Отправить бандл');
    expect(t('result.reshoot')).toBe('Переснять');
    expect(t('wizard.hints.orbitZone')).toBe(
      'Медленно обойдите зону по кругу, покажите все углы.',
    );
    expect(t('wizard.hints.arStarting')).toBe('Подождите — AR-камера запускается…');
    expect(t('wizard.tracking.ready')).toBe('AR готов');
    expect(t('wizard.tracking.unavailable')).toBe('AR недоступен');
  });

  it('formats the map card stats and lidar line', () => {
    expect(t('captures.stats', { duration: 22, count: 186 })).toBe('22 с · 186 кадров');
    expect(t('captures.lidarLine', { floor: 'пол найден' })).toBe('LiDAR · пол найден');
    expect(t('result.durationValue', { count: 22 })).toBe('22 с');
    expect(t('result.lidarValue', { count: 186 })).toBe('LiDAR · 186');
    expect(t('result.floorFound')).toBe('найден');
    expect(t('result.floorMissing')).toBe('не найден');
    expect(t('result.noLidarValue')).toBe('нет');
  });

  it('uses the product wording for the three reshoot reasons', () => {
    expect(localizePreflightMessage('duration_too_short', 'fallback')).toBe(
      'Запись должна длиться от 10 до 30 секунд',
    );
    expect(localizePreflightMessage('duration_short_for_zone', 'fallback')).toBe(
      'Запись должна длиться от 10 до 30 секунд',
    );
    expect(localizePreflightMessage('orbit_too_small', 'fallback')).toBe(
      'Нужен обход зоны: пройдите вокруг участка',
    );
    expect(localizePreflightMessage('zone_too_large', 'fallback')).toBe(
      'Зона слишком большая — снимите участок около 80×80 см',
    );
    expect(localizePreflightMessage('unknown_code', 'Исходный текст.')).toBe('Исходный текст.');
  });
});

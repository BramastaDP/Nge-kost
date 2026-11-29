import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { Tabs } from '../Tabs';
import { StokSheet } from './StokSheet';
import { WarungSheet } from './WarungSheet';

export function UsahaSheet({ initialTab = 'stok' }: { initialTab?: 'stok' | 'warung' }) {
  const [tab, setTab] = useState<string>(initialTab);
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'stok', label: t('usaha.tab_stok') },
        { id: 'warung', label: t('usaha.tab_warung') },
      ]}
    >
      {tab === 'warung' ? <WarungSheet /> : <StokSheet />}
    </Tabs>
  );
}

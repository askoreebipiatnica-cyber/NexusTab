import React from 'react';
import { useApp } from '../../state/AppContext';
import { SiteFavicon, SiteFaviconProps } from './SiteFavicon';

export type SiteIconProps = SiteFaviconProps;

export const SiteIcon: React.FC<SiteIconProps> = (props) => {
  const { state } = useApp();
  return (
    <SiteFavicon
      backdropMode={props.backdropMode ?? state.settings.iconBackdropMode}
      offlineMode={props.offlineMode ?? state.settings.strictOfflineMode}
      {...props}
    />
  );
};

export { SiteFavicon };

import React from 'react';
import { SiteFavicon, SiteFaviconProps } from './SiteFavicon';

export type SiteIconProps = SiteFaviconProps;

export const SiteIcon: React.FC<SiteIconProps> = (props) => {
  return <SiteFavicon {...props} />;
};

export { SiteFavicon };

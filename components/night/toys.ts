import { ImageSourcePropType } from 'react-native';
import { ToyId } from '@/lib/night';

export const TOY_IMAGES: Record<ToyId, ImageSourcePropType> = {
  bun: require('@/assets/night/bun.png'),
  teapot: require('@/assets/night/teapot.png'),
  siumai: require('@/assets/night/siumai.png'),
  steamer: require('@/assets/night/steamer.png'),
};

export const TOY_NAMES: Record<ToyId, string> = {
  bun: 'Bouncy Bun',
  teapot: 'Tippy Teapot',
  siumai: 'Silly Siu Mai',
  steamer: 'Steamy Basket',
};

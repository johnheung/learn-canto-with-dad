import { ImageSourcePropType } from 'react-native';
import { RoomId, ToyId } from '@/lib/night';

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

export const ROOM_IMAGES: Record<RoomId, ImageSourcePropType> = {
  stage: require('@/assets/night/rooms/stage.jpg'),
  dining: require('@/assets/night/rooms/dining.jpg'),
  store: require('@/assets/night/rooms/store.jpg'),
  kitchen: require('@/assets/night/rooms/kitchen.jpg'),
  lefthall: require('@/assets/night/rooms/lefthall.jpg'),
  vent: require('@/assets/night/rooms/vent.jpg'),
  righthall: require('@/assets/night/rooms/righthall.jpg'),
};

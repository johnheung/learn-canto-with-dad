import { ImageSourcePropType } from 'react-native';
import { RoomId, ToyId } from '@/lib/night';

interface ToyLook {
  images: Record<ToyId, ImageSourcePropType>;
  names: Record<ToyId, string>;
}

const SILLY: ToyLook = {
  images: {
    bun: require('@/assets/night/bun.png'),
    teapot: require('@/assets/night/teapot.png'),
    siumai: require('@/assets/night/siumai.png'),
    steamer: require('@/assets/night/steamer.png'),
  },
  names: { bun: 'Bouncy Bun', teapot: 'Tippy Teapot', siumai: 'Silly Siu Mai', steamer: 'Steamy Basket' },
};

const SCARY: ToyLook = {
  images: {
    bun: require('@/assets/night/bun-scary.png'),
    teapot: require('@/assets/night/teapot-scary.png'),
    siumai: require('@/assets/night/siumai-scary.png'),
    steamer: require('@/assets/night/steamer-scary.png'),
  },
  names: { bun: 'Broken Bun', teapot: 'Shattered Teapot', siumai: 'Staring Siu Mai', steamer: 'The Biting Basket' },
};

/** The toys' pictures and names: creepy, or silly for players who'd rather not be scared. */
export function toyLook(scary: boolean): ToyLook {
  return scary ? SCARY : SILLY;
}

export const ROOM_IMAGES: Record<RoomId, ImageSourcePropType> = {
  stage: require('@/assets/night/rooms/stage.jpg'),
  dining: require('@/assets/night/rooms/dining.jpg'),
  store: require('@/assets/night/rooms/store.jpg'),
  kitchen: require('@/assets/night/rooms/kitchen.jpg'),
  lefthall: require('@/assets/night/rooms/lefthall.jpg'),
  vent: require('@/assets/night/rooms/vent.jpg'),
  righthall: require('@/assets/night/rooms/righthall.jpg'),
};

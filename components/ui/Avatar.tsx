import { Avatar as DiceBear, Style } from '@dicebear/core';
import cats from '@dicebear/styles/cats.json';
import dogs from '@dicebear/styles/dogs.json';
import { Image } from 'expo-image';

const render = [
  (seed: string) => new DiceBear(new Style(cats), { seed }).toDataUri(),
  (seed: string) => new DiceBear(new Style(dogs), { seed }).toDataUri(),
];

/** A cat or a dog, always the same one for a given username. */
export function Avatar({ username, size }: { username: string; size: number }) {
  const pick = [...username].reduce((sum, char) => sum + char.charCodeAt(0), 0) % render.length;
  const uri = render[pick]!(username);

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      accessibilityLabel={`Avatar for ${username}`}
    />
  );
}

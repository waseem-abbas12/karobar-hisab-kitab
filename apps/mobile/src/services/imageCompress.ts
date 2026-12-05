import * as ImageManipulator from 'expo-image-manipulator';

/**
 * Free-Tier Survival Rule:
 * Compress parchi/receipt photos on-device (max width 1280px, ~75% JPEG quality)
 * before sending to Vision AI or Supabase Storage.
 */
export async function compressParchiImage(uri: string): Promise<{
  uri: string;
  base64: string;
  mimeType: 'image/jpeg';
}> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1280 } }],
    {
      compress: 0.75,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error('Failed to extract base64 image data');
  }

  return {
    uri: result.uri,
    base64: result.base64,
    mimeType: 'image/jpeg',
  };
}

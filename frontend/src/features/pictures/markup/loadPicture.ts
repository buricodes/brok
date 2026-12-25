export function loadPicture(address: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('That picture could not be opened.'));
    picture.src = address;
  });
}

export async function takePicture(agentId: string) {
  const picture = new Image();
  picture.src = `/brok/app/box-picture?agent=${encodeURIComponent(agentId)}&t=${Date.now()}`;
  return picture.decode().then(
    () => picture.src,
    () => '',
  );
}

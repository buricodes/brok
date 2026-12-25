import asyncio
import hmac
import os

KEY = os.environ['BOX_KEY'].encode()
LONGEST_HEAD = 65536


def shows_key(head):
    for line in head.split(b'\r\n')[1:]:
        name, _, value = line.partition(b':')
        if name.strip().lower() == b'x-box-key':
            return hmac.compare_digest(value.strip(), KEY)
    return False


async def carry(reader, writer):
    try:
        while part := await reader.read(65536):
            writer.write(part)
            await writer.drain()
    except OSError:
        pass
    finally:
        writer.close()


async def meet(reader, writer):
    try:
        head = await asyncio.wait_for(reader.readuntil(b'\r\n\r\n'), 10)
        if not shows_key(head):
            writer.write(b'HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
            await writer.drain()
            return writer.close()
        inside, outside = await asyncio.open_connection('127.0.0.1', 9222)
    except (OSError, asyncio.TimeoutError, asyncio.IncompleteReadError, asyncio.LimitOverrunError):
        return writer.close()
    outside.write(head)
    await asyncio.gather(carry(reader, outside), carry(inside, writer))


async def main():
    server = await asyncio.start_server(meet, '0.0.0.0', 9223, limit=LONGEST_HEAD)
    await server.serve_forever()


asyncio.run(main())

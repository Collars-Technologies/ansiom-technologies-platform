package com.ansiom.api.media;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Set;

/** Looks at the first bytes of a file, because its name and declared type can lie. */
final class FileTypes {
  private static final int HEAD = 16;
  private static final int PDF_END = 2048;
  private static final Set<String> MP4_BRANDS =
      Set.of("isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash");

  private FileTypes() {}

  /** File ending that belongs to the content, or null when it is not an allowed file. */
  static String recognise(MediaKind kind, Path path) throws IOException {
    try (RandomAccessFile file = new RandomAccessFile(path.toFile(), "r")) {
      if (file.length() < HEAD) {
        return null;
      }
      byte[] bytes = new byte[HEAD];
      file.readFully(bytes);
      String head = new String(bytes, StandardCharsets.ISO_8859_1);
      return switch (kind) {
        case IMAGE -> isPicture(head) ? "webp" : null;
        case VIDEO -> {
          if (head.startsWith("\u001aE\u00df\u00a3")) {
            yield "webm";
          }
          boolean mp4 = head.startsWith("ftyp", 4) && MP4_BRANDS.contains(head.substring(8, 12));
          yield mp4 ? "mp4" : null;
        }
        case MODEL_3D -> isModel(head, bytes, file.length()) ? "glb" : null;
        case PDF -> head.startsWith("%PDF-") && endsAsPdf(file) ? "pdf" : null;
      };
    }
  }

  private static boolean isPicture(String head) {
    return head.startsWith("\u00ff\u00d8\u00ff")
        || head.startsWith("\u0089PNG")
        || head.startsWith("RIFF") && head.startsWith("WEBP", 8);
  }

  /** The header of a .glb file states version 2 and the exact file size. */
  private static boolean isModel(String head, byte[] bytes, long length) {
    ByteBuffer numbers = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
    return head.startsWith("glTF")
        && numbers.getInt(4) == 2
        && Integer.toUnsignedLong(numbers.getInt(8)) == length;
  }

  /** An upload that broke off has no end mark. */
  private static boolean endsAsPdf(RandomAccessFile file) throws IOException {
    byte[] end = new byte[(int) Math.min(PDF_END, file.length())];
    file.seek(file.length() - end.length);
    file.readFully(end);
    return new String(end, StandardCharsets.ISO_8859_1).contains("%%EOF");
  }
}

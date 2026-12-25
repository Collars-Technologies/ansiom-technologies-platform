package com.ansiom.api.media;

import com.drew.imaging.ImageMetadataReader;
import com.drew.imaging.ImageProcessingException;
import com.drew.metadata.MetadataException;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.luciad.imageio.webp.WebPWriteParam;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

/**
 * Reads an uploaded picture and writes it again as WebP in three sizes. Writing it anew also drops
 * hidden data, such as the place where a phone photo was taken.
 */
final class Pictures {
  /** Longest side of each copy. The first one is the main file. */
  static final List<Integer> SIZES = List.of(2000, 960, 480);

  private static final int MIN_SIDE = 200;
  private static final int MAX_SIDE = 12_000;
  private static final long MILLION = 1_000_000;
  private static final long MAX_PIXELS = 64 * MILLION;

  /** The WebP reader cannot skip pixels, so large WebP files would need too much memory. */
  private static final long MAX_PIXELS_WEBP = 16 * MILLION;

  /** Larger pictures are read with fewer pixels to save memory. */
  private static final int READ_SIDE = 4000;

  private static final float QUALITY = 0.86f;

  static final class BadPicture extends Exception {
    BadPicture(String message) {
      super(message);
    }
  }

  /** The files belong to {@link #SIZES} by position. */
  record Prepared(List<Path> files, int width, int height) {}

  private Pictures() {}

  static Prepared prepare(Path source, Path folder) throws IOException, BadPicture {
    BufferedImage picture = turn(read(source), orientation(source));
    List<Path> files = new ArrayList<>();
    int width = 0;
    int height = 0;
    for (int size : SIZES) {
      // Each copy is made from the previous one, which is faster and just as sharp.
      picture = shrink(picture, size);
      if (files.isEmpty()) {
        width = picture.getWidth();
        height = picture.getHeight();
      }
      Path file = folder.resolve(size + ".webp");
      write(picture, file);
      files.add(file);
    }
    return new Prepared(files, width, height);
  }

  private static BufferedImage read(Path source) throws IOException, BadPicture {
    try (ImageInputStream in = ImageIO.createImageInputStream(source.toFile())) {
      Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
      if (!readers.hasNext()) {
        throw new BadPicture("This picture is damaged or not a real picture file");
      }
      ImageReader reader = readers.next();
      try {
        reader.setInput(in, true, true);
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        boolean webp = reader.getFormatName().toLowerCase(Locale.ROOT).contains("webp");
        check(width, height, webp ? MAX_PIXELS_WEBP : MAX_PIXELS);
        ImageReadParam how = reader.getDefaultReadParam();
        if (!webp) {
          int step = Math.ceilDiv(Math.max(width, height), READ_SIDE);
          how.setSourceSubsampling(step, step, 0, 0);
        }
        // For a JPEG that ends too early the reader only gives a warning and paints the rest grey.
        AtomicBoolean cutOff = new AtomicBoolean();
        reader.addIIOReadWarningListener((from, warning) -> {
          if (warning.contains("premature end of data")) {
            cutOff.set(true);
          }
        });
        BufferedImage picture = reader.read(0, how);
        if (cutOff.get()) {
          throw new BadPicture("This picture is damaged: a part of the file is missing");
        }
        return picture;
      } catch (IOException | RuntimeException e) {
        // Broken files make the readers fail in many different ways.
        throw new BadPicture("This picture is damaged or uses an unusual colour format");
      } finally {
        reader.dispose();
      }
    }
  }

  private static void check(int width, int height, long maxPixels) throws BadPicture {
    String size = " (" + width + " x " + height + "). ";
    if (Math.min(width, height) < MIN_SIDE) {
      throw new BadPicture(
          "This picture is too small" + size + "Each side needs at least " + MIN_SIDE + " pixels.");
    }
    if (Math.max(width, height) > MAX_SIDE || (long) width * height > maxPixels) {
      throw new BadPicture(
          "This picture has too many pixels"
              + size
              + "The limit is "
              + maxPixels / MILLION
              + " million.");
    }
  }

  /** How the camera was held, as a number from 1 to 8. */
  private static int orientation(Path source) {
    try {
      ExifIFD0Directory directory =
          ImageMetadataReader.readMetadata(source.toFile())
              .getFirstDirectoryOfType(ExifIFD0Directory.class);
      return directory != null && directory.containsTag(ExifIFD0Directory.TAG_ORIENTATION)
          ? directory.getInt(ExifIFD0Directory.TAG_ORIENTATION)
          : 1;
    } catch (ImageProcessingException | IOException | MetadataException e) {
      return 1;
    }
  }

  private static BufferedImage turn(BufferedImage in, int orientation) {
    int w = in.getWidth();
    int h = in.getHeight();
    AffineTransform move =
        switch (orientation) {
          case 2 -> new AffineTransform(-1, 0, 0, 1, w, 0);
          case 3 -> new AffineTransform(-1, 0, 0, -1, w, h);
          case 4 -> new AffineTransform(1, 0, 0, -1, 0, h);
          case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0);
          case 6 -> new AffineTransform(0, 1, -1, 0, h, 0);
          case 7 -> new AffineTransform(0, -1, -1, 0, h, w);
          case 8 -> new AffineTransform(0, -1, 1, 0, 0, w);
          default -> null;
        };
    if (move == null) {
      return in;
    }
    boolean sideways = orientation >= 5;
    BufferedImage out = blank(sideways ? h : w, sideways ? w : h, in);
    Graphics2D g = out.createGraphics();
    g.drawImage(in, move, null);
    g.dispose();
    return out;
  }

  private static BufferedImage shrink(BufferedImage in, int longestSide) {
    BufferedImage picture = in;
    while (true) {
      int side = Math.max(picture.getWidth(), picture.getHeight());
      boolean plain =
          picture.getType() == BufferedImage.TYPE_INT_RGB
              || picture.getType() == BufferedImage.TYPE_INT_ARGB;
      if (side <= longestSide && plain) {
        return picture;
      }
      // Halving step by step keeps thin lines that one large step would lose.
      int next = side <= longestSide ? side : Math.max(longestSide, side / 2);
      double part = (double) next / side;
      picture =
          scale(
              picture,
              Math.max(1, (int) Math.round(picture.getWidth() * part)),
              Math.max(1, (int) Math.round(picture.getHeight() * part)));
    }
  }

  private static BufferedImage scale(BufferedImage in, int width, int height) {
    BufferedImage out = blank(width, height, in);
    Graphics2D g = out.createGraphics();
    g.setRenderingHint(
        RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
    g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
    g.drawImage(in, 0, 0, width, height, null);
    g.dispose();
    return out;
  }

  private static BufferedImage blank(int width, int height, BufferedImage like) {
    boolean clear = like.getColorModel().hasAlpha();
    return new BufferedImage(
        width, height, clear ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
  }

  private static void write(BufferedImage picture, Path file) throws IOException {
    ImageWriter writer = ImageIO.getImageWritersByMIMEType("image/webp").next();
    Files.deleteIfExists(file);
    try (ImageOutputStream out = ImageIO.createImageOutputStream(file.toFile())) {
      WebPWriteParam how = new WebPWriteParam(writer.getLocale());
      how.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      how.setCompressionType("Lossy");
      how.setCompressionQuality(QUALITY);
      writer.setOutput(out);
      writer.write(null, new IIOImage(picture, null, null), how);
    } finally {
      writer.dispose();
    }
  }
}

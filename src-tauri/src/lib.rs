use ab_glyph::{FontRef, PxScale};
use base64::Engine;
use chrono::Local;
use image::{ImageBuffer, Rgba, RgbaImage};
use imageproc::drawing::draw_text_mut;
use imageproc::filter::gaussian_blur_f32;
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

// Embed the font at compile time
const FONT_DATA: &[u8] = include_bytes!("../fonts/Caveat.ttf");

/// Get the photos directory path (~/Documents/tauri-photos/)
fn get_photos_directory() -> Result<PathBuf, String> {
    let doc_dir = dirs::document_dir().ok_or("Could not find Documents directory")?;
    let photos_dir = doc_dir.join("tauri-photos");

    if !photos_dir.exists() {
        fs::create_dir_all(&photos_dir).map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    Ok(photos_dir)
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PhotoInfo {
    pub filename: String,
    pub path: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProcessedPhoto {
    pub image_data: String, // base64 encoded PNG with frame
    pub message: String,    // the message that was applied
}

/// Get the photos directory path
#[tauri::command]
fn get_photos_dir() -> Result<String, String> {
    let dir = get_photos_directory()?;
    Ok(dir.to_string_lossy().to_string())
}

/// Apply vintage photo effects: grayscale, contrast boost, slight blur, and noise
fn apply_vintage_effects(img: &RgbaImage) -> RgbaImage {
    let (width, height) = img.dimensions();
    let mut result: RgbaImage = ImageBuffer::new(width, height);
    let mut rng = rand::rng();

    // First pass: convert to grayscale with boosted contrast
    for y in 0..height {
        for x in 0..width {
            let pixel = img.get_pixel(x, y);
            let [r, g, b, a] = pixel.0;

            // Convert to grayscale using luminance formula
            let gray = (0.299 * r as f32 + 0.587 * g as f32 + 0.114 * b as f32) as u8;

            // Boost contrast (make blacks more intense, whites brighter)
            // Apply S-curve contrast adjustment
            let normalized = gray as f32 / 255.0;
            let contrasted = if normalized < 0.5 {
                // Darken shadows more aggressively
                (normalized * normalized * 1.8).min(0.5)
            } else {
                // Keep highlights but slightly muted
                1.0 - ((1.0 - normalized) * (1.0 - normalized) * 1.5).min(0.5)
            };
            
            // Clamp and convert back
            let final_gray = (contrasted * 255.0).clamp(0.0, 255.0) as u8;

            result.put_pixel(x, y, Rgba([final_gray, final_gray, final_gray, a]));
        }
    }

    // Apply slight gaussian blur for soft vintage look
    let blurred = gaussian_blur_f32(&result, 0.8);

    // Second pass: add film grain noise
    let mut final_result: RgbaImage = ImageBuffer::new(width, height);
    for y in 0..height {
        for x in 0..width {
            let pixel = blurred.get_pixel(x, y);
            let [r, _, _, a] = pixel.0;

            // Add subtle noise (film grain effect)
            let noise: i32 = rng.random_range(-15..=15);
            let noisy_val = (r as i32 + noise).clamp(0, 255) as u8;

            final_result.put_pixel(x, y, Rgba([noisy_val, noisy_val, noisy_val, a]));
        }
    }

    final_result
}

/// Process a photo: add vintage effects, polaroid frame and message
/// Returns the processed image as base64 (does NOT save to disk)
#[tauri::command]
fn process_photo(image_data: String, message: String) -> Result<ProcessedPhoto, String> {
    // Decode base64 image data
    let base64_data = image_data
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(&image_data);

    let decoded = base64::engine::general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    // Load the image
    let img = image::load_from_memory(&decoded)
        .map_err(|e| format!("Failed to load image: {}", e))?
        .to_rgba8();

    // Apply vintage effects (grayscale, contrast, blur, noise)
    let vintage_img = apply_vintage_effects(&img);

    let (img_width, img_height) = vintage_img.dimensions();

    // Polaroid frame dimensions
    let padding: u32 = 24;
    let bottom_padding: u32 = 80; // Extra space for message
    let frame_width = img_width + (padding * 2);
    let frame_height = img_height + padding + bottom_padding;

    // Create the polaroid frame (off-white/cream background for vintage feel)
    let mut framed_img: RgbaImage =
        ImageBuffer::from_pixel(frame_width, frame_height, Rgba([252, 250, 245, 255]));

    // Copy the vintage photo onto the frame
    for y in 0..img_height {
        for x in 0..img_width {
            let pixel = vintage_img.get_pixel(x, y);
            framed_img.put_pixel(x + padding, y + padding, *pixel);
        }
    }

    // Determine the message text
    let display_message = if message.trim().is_empty() {
        Local::now().format("%B %d, %Y").to_string()
    } else {
        message.clone()
    };

    // Load font and draw text
    let font = FontRef::try_from_slice(FONT_DATA).map_err(|e| format!("Failed to load font: {}", e))?;
    
    // Calculate font size based on frame width (responsive)
    let font_size = (frame_width as f32 * 0.06).clamp(24.0, 48.0);
    let scale = PxScale::from(font_size);
    
    // Calculate text position (centered horizontally, in the bottom area)
    let text_y = img_height + padding + 20;
    
    // Estimate text width for centering (approximate)
    let char_width = font_size * 0.5;
    let text_width = display_message.len() as f32 * char_width;
    let text_x = ((frame_width as f32 - text_width) / 2.0).max(padding as f32) as i32;

    // Draw the text with dark color
    let text_color = Rgba([40u8, 40u8, 40u8, 255u8]);
    draw_text_mut(
        &mut framed_img,
        text_color,
        text_x,
        text_y as i32,
        scale,
        &font,
        &display_message,
    );

    // Encode the processed image to PNG and then base64
    let mut png_buffer: Vec<u8> = Vec::new();
    {
        use image::ImageEncoder;
        let encoder = image::codecs::png::PngEncoder::new(&mut png_buffer);
        encoder
            .write_image(
                framed_img.as_raw(),
                frame_width,
                frame_height,
                image::ExtendedColorType::Rgba8,
            )
            .map_err(|e| format!("Failed to encode PNG: {}", e))?;
    }

    let base64_result = base64::engine::general_purpose::STANDARD.encode(&png_buffer);
    let image_data_url = format!("data:image/png;base64,{}", base64_result);

    Ok(ProcessedPhoto {
        image_data: image_data_url,
        message: display_message,
    })
}

/// Save a processed photo to disk
/// Takes an already-processed image (with frame) and saves it
#[tauri::command]
fn save_processed_photo(image_data: String) -> Result<PhotoInfo, String> {
    // Decode base64 image data
    let base64_data = image_data
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(&image_data);

    let decoded = base64::engine::general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    // Generate filename with timestamp
    let timestamp = Local::now().format("%Y%m%d_%H%M%S").to_string();
    let filename = format!("photo_{}.png", timestamp);

    // Save to photos directory
    let photos_dir = get_photos_directory()?;
    let file_path = photos_dir.join(&filename);

    fs::write(&file_path, &decoded).map_err(|e| format!("Failed to save image: {}", e))?;

    Ok(PhotoInfo {
        filename,
        path: file_path.to_string_lossy().to_string(),
        created_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
    })
}

/// List all photos in the photos directory
#[tauri::command]
fn list_photos() -> Result<Vec<PhotoInfo>, String> {
    let photos_dir = get_photos_directory()?;

    let mut photos: Vec<PhotoInfo> = Vec::new();

    let entries =
        fs::read_dir(&photos_dir).map_err(|e| format!("Failed to read directory: {}", e))?;

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let path = entry.path();

        if path.is_file() {
            if let Some(ext) = path.extension() {
                if ext == "png" || ext == "jpg" || ext == "jpeg" {
                    let filename = path
                        .file_name()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .to_string();

                    let metadata = fs::metadata(&path);
                    let created_at = if let Ok(meta) = metadata {
                        if let Ok(created) = meta.created() {
                            let datetime: chrono::DateTime<Local> = created.into();
                            datetime.format("%Y-%m-%d %H:%M:%S").to_string()
                        } else {
                            "Unknown".to_string()
                        }
                    } else {
                        "Unknown".to_string()
                    };

                    photos.push(PhotoInfo {
                        filename,
                        path: path.to_string_lossy().to_string(),
                        created_at,
                    });
                }
            }
        }
    }

    // Sort by filename (which includes timestamp) in descending order
    photos.sort_by(|a, b| b.filename.cmp(&a.filename));

    Ok(photos)
}

/// Delete a photo by filename
#[tauri::command]
fn delete_photo(filename: String) -> Result<(), String> {
    let photos_dir = get_photos_directory()?;
    let file_path = photos_dir.join(&filename);

    if !file_path.exists() {
        return Err(format!("Photo not found: {}", filename));
    }

    fs::remove_file(&file_path).map_err(|e| format!("Failed to delete photo: {}", e))?;

    Ok(())
}

/// Get photo data as base64
#[tauri::command]
fn get_photo_data(filename: String) -> Result<String, String> {
    let photos_dir = get_photos_directory()?;
    let file_path = photos_dir.join(&filename);

    if !file_path.exists() {
        return Err(format!("Photo not found: {}", filename));
    }

    let data = fs::read(&file_path).map_err(|e| format!("Failed to read photo: {}", e))?;
    let base64_data = base64::engine::general_purpose::STANDARD.encode(&data);

    Ok(format!("data:image/png;base64,{}", base64_data))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_photos_dir,
            process_photo,
            save_processed_photo,
            list_photos,
            delete_photo,
            get_photo_data
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

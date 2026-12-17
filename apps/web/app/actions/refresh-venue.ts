"use server";

import { updateTag } from "next/cache";

/**
 * Chủ sân vừa sửa / tạm ngừng / xóa sân → xóa bộ nhớ đệm trang công khai để khách thấy ngay
 * (trang sân & danh sách sân được cache 30 giây cho nhanh).
 */
export async function refreshVenueCache(venueId: string) {
  updateTag(`venue-${venueId}`);
  updateTag("venues");
}

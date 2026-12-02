export type MascotMood = 'idle' | 'sad' | 'sweat' | 'happy' | 'celebrate';

export const MASCOT_MESSAGES: Record<MascotMood, string[]> = {
  idle: [
    'Tập trung nhé, bạn làm tốt lắm!',
    'Thử tự nhẩm nghĩa trước khi lật thẻ nha!',
    'Mỗi ngày vài phút, chữ Hán nhớ cực lâu!',
  ],
  sad: [
    'Huhu hơi quên xíu, lát mình ôn lại nhé!',
    'Đừng buồn nha, quên một lần sẽ nhớ sâu gấp đôi!',
    'Hơi tiếc xíu thôi, mình thử lại sau vài thẻ nha!',
  ],
  sweat: [
    'Cố lên, sắp nhớ chắc rồi!',
    'Hơi căng chút xíu nhưng bạn sắp chinh phục được rồi!',
    'Kiên trì thêm tí nữa thôi, giỏi lắm!',
  ],
  happy: [
    'Đỉnh quá! Nhớ lâu rồi nè!',
    'Siêu trí nhớ! Quá xuất sắc luôn!',
    'Chuẩn không cần chỉnh, tiếp tục phong độ nhé!',
  ],
  celebrate: [
    'Hoan hô! Bạn đã hoàn thành xuất sắc phiên học hôm nay!',
    'Tuyệt vời ông mặt trời! Xứng đáng nhận vương miện!',
  ],
};

export function pickMascotMessage(
  mood: MascotMood,
  variant: 'good' | 'easy' | 'default' = 'default',
): string {
  if (mood === 'happy' && variant === 'easy') {
    const easyPool = [
      'Siêu trí nhớ! Quá đỉnh luôn!',
      'Nhanh như chớp, xứng đáng 10 điểm!',
      'Tuyệt đỉnh! Từ này đã vào bộ nhớ dài hạn!',
    ];
    return easyPool[Math.floor(Math.random() * easyPool.length)];
  }
  if (mood === 'happy' && variant === 'good') {
    const goodPool = [
      'Đỉnh quá! Nhớ lâu rồi nè!',
      'Chuẩn luôn! Giữ vững phong độ nhé!',
      'Quá mượt mà, tiếp tục nào!',
    ];
    return goodPool[Math.floor(Math.random() * goodPool.length)];
  }
  const list = MASCOT_MESSAGES[mood];
  return list[Math.floor(Math.random() * list.length)];
}

import {
  CurriculumTopic,
  EducationLevelId,
  GradeNumber,
  MatrixRowLessonItem,
} from '../types/domain';

export interface SelectableMatrixLesson {
  id: string;
  semester: 'HK1' | 'HK2';
  lessonName: string; // VD: "Bài 1. Giới thiệu về Khoa học tự nhiên"
  periodsCount: number; // VD: 2
  chapterCode: string;
  chapterTitle: string;
  learningOutcomeCode: string;
  learningOutcomeText: string;
  outcomesList?: string[]; // Danh sách từng Yêu cầu cần đạt đơn lẻ của bài học (đã lược bỏ ký hiệu NLS & AI)
}

/**
 * Chỉ cắt bỏ hậu tố (Định hướng NLS/AI, Lồng ghép BĐKH/GDQP-AN...) khi phần YCCĐ cốt lõi phía trước đủ nội dung
 * (tránh làm trống các bài Tiểu học chỉ ghi chú nội dung tích hợp trong adjustedContent).
 */
function stripTrailingBlockIfCoreExists(text: string, regex: RegExp): string {
  const match = regex.exec(text);
  if (!match || match.index === undefined) return text;
  const before = text
    .slice(0, match.index)
    .replace(/\b(?:YCCĐ|Yêu\s+cầu\s+cần\s+đạt)\s*:\s*/gi, '')
    .trim();
  if (before.length >= 12) {
    return text.slice(0, match.index).trim();
  }
  return text;
}

/**
 * Kiểm tra một mệnh đề/câu có phải hoàn toàn là ghi chú tích hợp/lồng ghép/công cụ AI/NLS
 * (không phải Yêu cầu cần đạt cốt lõi của môn học) hay không.
 */
function isIntegrationOrMetaNoiseClause(
  clause: string,
  subject?: string
): boolean {
  const s = (clause || '').trim();
  if (!s || s.length < 8) return true;

  const subjLower = (subject || '').toLowerCase();
  const isItOrTechSubject =
    subjLower.includes('tin học') || subjLower.includes('công nghệ');
  const isEthicsOrCivics =
    subjLower.includes('đạo đức') ||
    subjLower.includes('giáo dục công dân') ||
    subjLower.includes('trải nghiệm');

  // 1. Nhãn tích hợp / lồng ghép / định hướng rõ ràng
  if (
    /^(?:tích\s+hợp|lồng\s+ghép|định\s+hướng(?:\s+phát\s+triển)?|năng\s+lực\s+số|khung\s+năng\s+lực\s+số|giáo\s+dục\s+an\s+toàn\s+giao\s+thông|chủ\s+đề\s+stem\s+tại|điều\s+chỉnh\s+nội\s+dung)\b/i.test(
      s
    )
  ) {
    return true;
  }

  // 2. Nhãn lồng ghép Tiểu học & THCS (QCN, QPAN, Lý tưởng cách mạng, Đạo đức lối sống, Tiết kiệm nguồn nước, BVMT, ATGT...)
  if (
    /^(?:(?:giáo\s+dục\s+)?(?:quyền\s+con\s+người|lý\s+tưởng\s+cách\s+mạng|đạo\s+đức\s*,?\s*lối\s+sống)|tiết\s+kiệm\s+và\s+bảo\s+vệ|bảo\s+vệ\s+môi\s+trường|giáo\s+dục\s+địa\s+phương|an\s+toàn\s+giao\s+thông|qpan|gdqp(?:\s*[-&/]\s*an)?|anqp|bđkh|pctt|gdbvmt|tthcm|kns)(?:[^:.]{0,60}):/i.test(
      s
    )
  ) {
    if (
      !isEthicsOrCivics ||
      /^(?:qpan|gdqp|anqp|bđkh|pctt|tiết\s+kiệm\s+và\s+bảo\s+vệ|an\s+toàn\s+giao\s+thông)/i.test(
        s
      )
    ) {
      return true;
    }
  }

  // 3. Ghi chú tích hợp chéo bài hoặc mã NLS/GDQP/BĐKH còn sót
  if (
    /\b(?:GD\s*BVMT|GDĐP|GDQP|QPAN|ANQP|BĐKH|PCTT|QCN|KNS|NLS)\b/i.test(s) &&
    /(?:tích\s+hợp|lồng\s+ghép|tại\s+Bài|giáo\s+dục|HS\s+biết|HS\s+tự\s+hào|liên\s+hệ)/i.test(
      s
    )
  ) {
    return true;
  }

  // 3b. Cụm tích hợp giữa câu (VD: "ứng dụng học tập tích hợp", "Tích hợp Năng lực số", "Tích hợp :")
  if (
    /(?:tích\s+hợp\s+(?:năng\s+lực\s+số|giáo\s+dục\s+lý\s+tưởng|giáo\s+dục\s+đạo\s+đức)|tích\s+hợp\s*:|ứng\s+dụng\s+học\s+tập\s+tích\s+hợp)/i.test(
      s
    )
  ) {
    return true;
  }

  // 4. Ghi chú hoạt động giáo viên / công cụ số (Quizizz, Google, YouTube, Canva, AutoDraw, Padlet, Edge, Scratch...)
  if (
    /^(?:GV\s+(?:chọn|hướng\s+dẫn|cho\s+HS|tổ\s+chức)|Thảo\s+luận\s*:\s*AI\b|AI\s*:)/i.test(
      s
    ) ||
    /\b(?:Quizizz|AutoDraw|Scribble\s+Diffusion|Google\s+(?:Search|Meet|Classroom|Calendar|Docs|Slides|Forms|Earth|Maps|Translate)|Microsoft\s+Edge|YouTube|Canva|PowerPoint|Padlet|Kahoot|Wordwall|Azota|ChatGPT|Gemini)\b/i.test(
      s
    )
  ) {
    return true;
  }

  // 5. Mệnh đề nói về AI / trợ lí số / môi trường số / dự án máy học trong các môn KHÔNG phải Tin học/Công nghệ
  if (
    !isItOrTechSubject &&
    (/(?:\bAI\b|\bchatbot\b|\bScratch\b|trợ\s+l[íý]\s+(?:ảo|số)|trí\s+tuệ\s+nhân\s+tạo|rô-?bốt\s+AI|robot\/AI|dạy\s+máy|huấn\s+luyện\s+máy|ứng\s+dụng\s+số|học\s+liệu\s+số|từ\s+điển\s+số|poster\s+số|bản\s+đồ\s+ý\s+tưởng\s+số|phương\s+tiện\s+giao\s+tiếp\s+số|video\s+ngắn\/bài\s+trình\s+chiếu|môi\s+trường\s+số|website\s+lạ|dữ\s+liệu\s+cá\s+nhân|nội\s+dung\s+giật\s+gân\s+trên\s+mạng|phòng\s+họp\s+trực\s+tuyến|công\s+cụ\s+gợi\s+ý\s+sách|ghi\s+nguồn\s+khi\s+đưa\s+vào\s+bài\s+viết|nguồn\s+tin\s+cậy)/i.test(
      s
    ) ||
      /^(?:HS\s+)?(?:xem\s+phản\s+hồi|lập\s+thư\s+mục|tìm\s+kiếm\s+.*môi\s+trường\s+số|bảo\s+vệ\s+dữ\s+liệu\s+cá\s+nhân|trao\s+đổi\s+trực\s+tuyến|tra\s+cứu\s+(?:thông\s+tin|tư\s+liệu)\s+về|sưu\s+tầm\s+ảnh\s+.*ghi\s+nguồn|chia\s+sẻ\s+.*trên\s+|tạo\s+(?:video|poster|bài\s+trình\s+chiếu))/i.test(
        s
      ))
  ) {
    return true;
  }

  // 5b. Câu ghi chú đạo đức/nguồn nước đi kèm sau nhãn tích hợp trong các môn Toán / Tiếng Việt
  if (
    !isEthicsOrCivics &&
    /^(?:Giáo\s+dục\s+tình\s+yêu\s+quê\s+hương|Không\s+xả\s+rác\s+xuống\s+sông|Nhắc\s+HS\s+sử\s+dụng\s+nước|Sử\s+dụng\s+điện\s*[-–]\s*nước\s+tiết\s+kiệm)/i.test(
      s
    )
  ) {
    return true;
  }

  // 6. Mảnh ngắn vỡ sau khi xóa mã (VD: "Tích hợp.c.", "c.", "b.")
  if (/^(?:tích\s+hợp|lồng\s+ghép)?\s*[.,;:\-]*\s*[a-z0-9]?\s*\.?$/i.test(s)) {
    return true;
  }

  return false;
}

/**
 * Lược bỏ triệt để các ký hiệu viết tắt Năng lực số (NLS), Trí tuệ nhân tạo (AI),
 * ghi chú tuần/tiết, ghi chú lồng ghép/tích hợp của bài khác và ghi chú kiểm tra định kì
 * để Yêu cầu cần đạt ngắn gọn, chính xác đúng bài học.
 */
export function cleanLearningOutcomeText(
  rawText: string,
  lessonName?: string,
  subject?: string
): string {
  if (!rawText) return '';
  let text = rawText.trim();

  // 1. Bỏ phần tiền tố "[Tuần ... - Tiết ... (... tiết)]:", "[Chủ đề X: ...]:", "[Đọc: ... (3 tiết)]:" nếu chuỗi lấy từ lo.description
  text = text.replace(
    /^[\s\S]*?\[[^\]]*(?:Tuần|Tiết|Chủ\s+đề|Chương)[^\]]*\]\s*:\s*/i,
    ''
  );

  // 1b. Bỏ tiền tố "Tiết 5 (Lesson 1: 1,2,3):" / "Tiết 1: Năng lực số :" / "Tiết 2: :"
  text = text.replace(
    /(?:^|[.;\n]\s*)Tiết\s+\d+(?:\s*\([^)]*\))?\s*:\s*(?:Năng\s+lực\s+số\s*:\s*|:\s*)?/gi,
    '\n'
  );
  text = text.replace(/\bNăng\s+lực\s+số\s*:\s*/gi, '');

  // 2. Cắt bỏ hoàn toàn các khối đuôi "Định hướng...", "Phát triển NLS/AI...", "Lồng ghép...", "Tích hợp..."
  // khi phía trước đã có nội dung YCCĐ môn học cốt lõi.
  text = stripTrailingBlockIfCoreExists(
    text,
    /(?:[.;\n]|^)\s*Định\s+hướng(?:\s+phát\s+triển)?(?:\s*(?:NLS|AI|năng\s+lực\s+số|Lồng\s+ghép|Tích\s+hợp|BĐKH|PCTT|GDQP(?:-?AN|&AN)?|QPAN|STEM|[&/–-]|và))*\s*:[\s\S]*$/i
  );
  text = stripTrailingBlockIfCoreExists(
    text,
    /(?:[.;\n]|^)\s*Lồng\s+ghép(?:\s*(?:&|và)\s*Định\s+hướng)?(?:\s*(?:nội\s+dung|GD\s*QP(?:\s*(?:&|và|-)\s*AN)?|QPAN|ANQP|NLS|AI|năng\s+lực\s+số|BĐKH|PCTT|GDĐP|BVMT|QCN|ATGT|ĐĐLS|KNS|STEM|[&/–-]|và))*\s*:[\s\S]*$/i
  );
  text = stripTrailingBlockIfCoreExists(
    text,
    /(?:[.;\n]|^)\s*(?:Định\s+hướng\s+phát\s+triển|Phát\s+triển)\s+(?:NLS|năng\s+lực\s+số|AI\b)[\s\S]*$/i
  );
  text = stripTrailingBlockIfCoreExists(
    text,
    /(?:[.;\n]|^)\s*NLS\s*[-–&/]\s*AI\s*:[\s\S]*$/i
  );
  text = stripTrailingBlockIfCoreExists(
    text,
    /(?:[.;\n])\s*(?:Lồng\s+ghép|Tích\s+hợp)\s+(?:NLS|AI|năng\s+lực\s+số|trí\s+tuệ\s+nhân\s+tạo|QCN|GD\s+Quyền|GD\s+địa\s+phương|GD\s+đạo\s+đức|GD\s+Lý\s+tưởng|GDBVMT|BVMT|ATGT|QPAN|ANQP|GD\s*QP(?:\s*(?:&|và|-)\s*AN)?|BĐKH|PCTT|ĐĐLS|KNS|STEM|GDĐP|GDSK|TTHCM|nội\s+dung\s+GD|đạo\s+đức|lý\s+tưởng|giáo\s+dục)\b[\s\S]*$/i
  );

  // 2b. Loại bỏ triệt để các mệnh đề ghi chú tích hợp chéo bài (VD: "AI B2 tại Bài 2...", "BĐKH tại Bài 3...", "Bài 2 tích hợp BĐKH & AI...")
  text = text.replace(
    /(?:^|[.;\n])\s*(?:AI\s+(?:NL[a-d]\b)?\s*(?:\([^)]*\))?\s*(?:[A-D]\d+(?:\.\d+)?)?\s*(?:tại|ở)\s+(?:Bài|Chủ\s+đề|Unit)\s+[^.;\n]*)/gi,
    ''
  );
  text = text.replace(
    /(?:^|[.;\n])\s*(?:BĐKH|GD\s*QP[-&]?AN|QPAN|Chủ\s+đề\s+STEM)\s*(?:tại|ở)\s+(?:Bài|Chủ\s+đề|Unit)\s+[^.;\n]*/gi,
    ''
  );
  text = text.replace(
    /(?:^|[.;\n])\s*(?:Bài|Chủ\s+đề)\s+\d+[^.;\n]*\btích\s+hợp\s+(?:BĐKH|AI|NLS|GD\s*QP[-&]?AN|QPAN|PCTT)[^.;\n]*/gi,
    ''
  );

  // 3. Xử lý các dòng gạch đầu dòng "- Tích hợp NLS ...:" / "- Tích hợp AI ...:"
  text = text.replace(
    /(?:^|\n)\s*[-•+]?\s*Nội\s+dung\s+(?:điều\s+chỉnh(?:,\s*bổ\s+sung)?|giữ\s+nguyên|bổ\s+sung)\s*:\s*/gi,
    '\n'
  );

  // 4. Loại bỏ nhãn "YCCĐ:" hoặc "Yêu cầu cần đạt:"
  text = text.replace(/\b(?:YCCĐ|Yêu\s+cầu\s+cần\s+đạt)\s*:\s*/gi, '');

  // 5. Loại bỏ tất cả các mã ký hiệu viết tắt NLS (VD: 1.1.CB1a, 4.1.TC1a, 5.2.TC2b, 3.1.NC1a) và mã AI (VD: AI 7.A3.1, 4.A1.1, 8.B2.MR1)
  text = text.replace(
    /\(\s*(?:NLS|AI)?\s*[1-9]\.[0-9A-D][^)]*\)/gi,
    ''
  );
  text = text.replace(
    /\b(?:NLS\s*)?[1-6]\.[1-9]\.?(?:CB|TC|NC)[0-9]*[a-e]?\b/gi,
    ''
  );
  text = text.replace(
    /\b(?:AI\s*)?[1-9]\.[A-D][1-9]\.(?:[0-9]+|MR[0-9]+)\b/gi,
    ''
  );
  text = text.replace(/\bAI\s*\([^)]*\)/gi, '');
  text = text.replace(/\((?:[^)]*\b(?:NLS|AI)\b[^)]*)\)/gi, '');
  text = text.replace(/\bNL[a-e]\b/g, '');
  text = text.replace(/\bNLS\s*[-–&/]\s*AI\b/gi, '');
  text = text.replace(/\bNLS\b/g, '');

  // 6. Loại bỏ ghi chú "(Bài 1)", "(Bài 2, 3)" còn sót lại sau khi xóa mã NLS/AI
  text = text.replace(
    /\(\s*(?:Bài(?:\s+tập\s+cuối\s+chương)?|Unit|Chủ\s+đề|Tiết(?:\s+PPCT)?)\s+[^)]*\)/gi,
    ''
  );

  // 7. Loại bỏ ghi chú "Kiểm tra giữa/cuối học kì ... (90 phút / Tiết ...)"
  text = text.replace(
    /(?:^|[.;\n]\s*|\s+)(?:Ôn\s+tập\s*(?:&|và|,)?\s*)?Kiểm\s+tra\s+(?:giữa|cuối|định\s+k[ìy])\s*(?:học\s*)?(?:k[ìy]|HK)?\s*[I12V]*\s*(?:\([^)]*\))?\.?/gi,
    ''
  );

  // 7b. Loại bỏ các nhãn rỗng còn sót lại (VD: "Định hướng & BĐKH:", "Tích hợp :", "Tích hợp.c.", ": - ")
  text = text.replace(
    /(?:^|[.;\n])\s*(?:Định\s+hướng|Tích\s+hợp|Lồng\s+ghép)(?:\s*(?:&|và|-|–)\s*(?:BĐKH|AI|NLS|Lồng\s+ghép|PCTT|GDĐP|BVMT))*\s*(?:\.[a-z]\b)?\s*:?\s*(?=[.;\n]|$)/gi,
    ''
  );
  text = text.replace(/\s*:\s*-\s*/g, '\n');

  // 7c. Lọc từng câu/dòng: loại bỏ các câu thuần túy là ghi chú tích hợp/lồng ghép/công cụ AI-NLS không thuộc YCCĐ môn học
  const candidateSegments = text
    .split(/(?:\r?\n+|\.\s+(?=[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ]))/)
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0 && !isIntegrationOrMetaNoiseClause(seg, subject));

  text = candidateSegments.join('\n');

  // 8. Làm sạch dấu câu thừa sau khi lược bỏ mã
  text = text
    .replace(/\s*[,;&:]+\s*(?=[.;\n]|$)/g, '')
    .replace(/(?:^|\n)\s*[-•+,;:.\s]*(?=[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴa-zđ0-9])/g, (m) =>
      m.startsWith('\n') ? '\n' : ''
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();

  if (!text && lessonName) {
    return buildLessonFallbackOutcomes(lessonName, subject).join('\n');
  }
  return text;
}

// Bổ sung Yêu cầu cần đạt chi tiết theo từng bài học cho các bài học THCS có YCCĐ gộp ngắn
const DETAILED_LESSON_OUTCOMES_BY_NAME: Record<string, string[]> = {
  // Tin học 7
  'bài 1. thiết bị vào - ra': [
    'Nhận biết và nêu được chức năng của các thiết bị vào - ra cơ bản trong máy tính.',
    'Thực hiện kết nối đúng cách và sử dụng an toàn các thiết bị vào - ra thông dụng.',
  ],
  'bài 2. phần mềm máy tính': [
    'Phân biệt được chức năng của hệ điều hành và phần mềm ứng dụng trên máy tính.',
    'Nêu được tên một số phần mềm ứng dụng thông dụng, phần mềm nguồn mở và phần mềm thương mại.',
  ],
  'bài 3. quản lý dữ liệu trong máy tính': [
    'Thực hiện được các thao tác tạo, sao chép, di chuyển, đổi tên thư mục và tệp tin trong máy tính.',
    'Nêu và thực hiện được các biện pháp bảo vệ an toàn dữ liệu (sao lưu dữ liệu, phòng chống virus).',
  ],
  'bài 4. mạng xã hội và một số kênh trao đổi thông tin trên internet': [
    'Nêu được chức năng cơ bản của mạng xã hội và một số kênh trao đổi thông tin trên Internet.',
    'Sử dụng được một số chức năng cơ bản của mạng xã hội để giao lưu và chia sẻ thông tin an toàn.',
  ],
  'bài 5. ứng xử trên mạng': [
    'Thực hiện giao tiếp và ứng xử có văn hóa, đúng quy tắc đạo đức trong môi trường mạng.',
    'Biết cách tự bảo vệ thông tin cá nhân và tìm kiếm sự trợ giúp khi gặp tình huống bắt nạt trên mạng.',
  ],
  'bài 6. làm quen với phần mềm bảng tính': [
    'Nhận biết được các thành phần cơ bản trên màn hình làm việc của phần mềm bảng tính.',
    'Nhập, chỉnh sửa và định dạng được dữ liệu cơ bản trong trang tính.',
  ],
  'bài 7. tính toán tự động trên bảng tính': [
    'Biết cách nhập công thức tính toán tự động và sử dụng địa chỉ ô tính trong công thức.',
    'Thực hiện sao chép công thức và vận dụng tính toán dữ liệu thực tế trên trang tính.',
  ],
  'bài 8. công cụ hỗ trợ tính toán': [
    'Sử dụng được các hàm cơ bản (SUM, AVERAGE, MAX, MIN, COUNT) để tính toán trên bảng tính.',
    'Vận dụng đúng các hàm tính toán để giải quyết bài toán thống kê thực tiễn.',
  ],
  'bài 9. trình bày bảng tính': [
    'Định dạng được phông chữ, căn lề, kẻ khung và màu nền cho bảng dữ liệu.',
    'Thực hiện chèn, xóa hàng, cột và trình bày trang tính rõ ràng, thẩm mỹ.',
  ],
  'bài 10. hoàn thiện bảng tính': [
    'Thực hiện kiểm tra, thiết lập trang in và quản lý sổ tính có nhiều trang tính.',
    'Hoàn thiện bảng tính tổng hợp phục vụ bài toán quản lý thực tế.',
  ],
};

/**
 * Chuẩn hóa tên môn học từ hồ sơ phân quyền/phân công giảng dạy sang tên môn chuẩn trong Ngân hàng câu hỏi & Chương trình GDPT 2018
 */
export function normalizeCanonicalSubjectName(
  rawSubject: string,
  levelId?: EducationLevelId | string
): string {
  const s = (rawSubject || '').trim();
  if (!s) return s;
  const lower = s.toLowerCase();
  if (
    lower === 'ngoại ngữ 1' ||
    lower === 'ngoại ngữ 1 (tiếng anh)' ||
    lower === 'tiếng anh'
  ) {
    return 'Tiếng Anh';
  }
  if (
    lower === 'vật lí' ||
    lower === 'vật lý' ||
    lower === 'hóa học' ||
    lower === 'hoá học' ||
    lower === 'sinh học' ||
    lower === 'khoa học tự nhiên'
  ) {
    return levelId === EducationLevelId.PRIMARY || levelId === 'PRIMARY'
      ? 'Khoa học'
      : 'Khoa học tự nhiên';
  }
  if (
    lower === 'lịch sử' ||
    lower === 'địa lí' ||
    lower === 'địa lý' ||
    lower === 'lịch sử & địa lí' ||
    lower === 'lịch sử & địa lý' ||
    lower === 'lịch sử và địa lý' ||
    lower === 'lịch sử và địa lí'
  ) {
    return 'Lịch sử và Địa lí';
  }
  if (lower === 'gdcd' || lower === 'giáo dục công dân') {
    return 'Giáo dục công dân';
  }
  if (lower === 'gdđp' || lower === 'nội dung giáo dục của địa phương') {
    return 'Nội dung giáo dục của địa phương';
  }
  if (lower === 'hđtn' || lower === 'hđtn, hn' || lower.startsWith('hoạt động trải nghiệm')) {
    return levelId === EducationLevelId.PRIMARY || levelId === 'PRIMARY'
      ? 'Hoạt động trải nghiệm'
      : 'Hoạt động trải nghiệm, hướng nghiệp';
  }
  if (lower === 'gdkt&pl' || lower === 'giáo dục kinh tế và pháp luật') {
    return 'Giáo dục công dân';
  }
  if (lower === 'nghệ thuật (âm nhạc)' || lower === 'âm nhạc') {
    return levelId === EducationLevelId.PRIMARY || levelId === 'PRIMARY'
      ? 'Nghệ thuật (Âm nhạc)'
      : 'Âm nhạc';
  }
  if (
    lower === 'nghệ thuật (mĩ thuật)' ||
    lower === 'nghệ thuật (mỹ thuật)' ||
    lower === 'mĩ thuật' ||
    lower === 'mỹ thuật'
  ) {
    return levelId === EducationLevelId.PRIMARY || levelId === 'PRIMARY'
      ? 'Nghệ thuật (Mĩ thuật)'
      : 'Mĩ thuật';
  }
  if (lower === 'gdtc' || lower === 'thể dục' || lower === 'giáo dục thể chất') {
    return 'Giáo dục thể chất';
  }
  return s;
}

/**
 * Kiểm tra hai tên môn học có tương đương nhau theo Chương trình GDPT 2018 hay không
 */
export function areSubjectNamesEquivalent(subjA: string, subjB: string): boolean {
  const a = (subjA || '').trim();
  const b = (subjB || '').trim();
  if (!a || !b) return false;
  if (a.toLowerCase() === b.toLowerCase()) return true;
  const normAPrimary = normalizeCanonicalSubjectName(a, EducationLevelId.PRIMARY).toLowerCase();
  const normBPrimary = normalizeCanonicalSubjectName(b, EducationLevelId.PRIMARY).toLowerCase();
  if (normAPrimary === normBPrimary) return true;
  const normASec = normalizeCanonicalSubjectName(
    a,
    EducationLevelId.LOWER_SECONDARY
  ).toLowerCase();
  const normBSec = normalizeCanonicalSubjectName(
    b,
    EducationLevelId.LOWER_SECONDARY
  ).toLowerCase();
  return normASec === normBSec;
}

/**
 * Tách nội dung Yêu cầu cần đạt của một bài học thành danh sách từng Yêu cầu cần đạt riêng biệt
 * (Mỗi Yêu cầu cần đạt hiển thị trên 1 dòng và có bộ ô nhập số lượng câu hỏi riêng).
 */
export function splitLessonOutcomes(
  rawOrCleanedText: string,
  lessonName?: string,
  subject?: string
): string[] {
  if (lessonName) {
    const normName = lessonName
      .replace(/\s*\(\d+\s*tiết[^)]*\)\s*$/i, '')
      .trim()
      .toLowerCase();
    if (DETAILED_LESSON_OUTCOMES_BY_NAME[normName]) {
      return DETAILED_LESSON_OUTCOMES_BY_NAME[normName];
    }
  }

  const cleaned = cleanLearningOutcomeText(
    rawOrCleanedText,
    lessonName,
    subject
  );
  if (!cleaned) {
    return lessonName
      ? buildLessonFallbackOutcomes(lessonName, subject)
      : ['Đạt chuẩn kiến thức, kĩ năng theo chương trình quy định.'];
  }

  // Bước 1: Tách theo xuống dòng, dấu chấm phẩy (;), hoặc dấu chấm câu kết thúc ý (. + Chữ hoa)
  const primaryParts = cleaned
    .split(
      /(?:\r?\n+|;\s*|\.\s+(?=[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ]))/
    )
    .map((s) => s.replace(/^[-•+*]+\s*/, '').trim())
    .filter((s) => s.length >= 8);

  const finalOutcomes: string[] = [];

  // Bước 2: Nếu một mệnh đề gộp nhiều động từ hành động nhận thức (VD: "Trình bày được ... và phân biệt được ...") -> tách thành từng dòng YCCĐ
  const verbSplitRegex =
    /(?:,\s*|\s+và\s+|\s+đồng\s+thời\s+)(?=(?:nêu|trình\s+bày|phân\s+biệt|nhận\s+biết|mô\s+tả|giải\s+thích|vận\s+dụng|thực\s+hiện|sử\s+dụng|xác\s+định|tính\s+toán|tính\s+được|vẽ\s+được|đọc\s+và\s+viết|so\s+sánh|phân\s+tích|đánh\s+giá|lựa\s+chọn|thiết\s+lập|biểu\s+diễn|chứng\s+minh|giải\s+quyết|nhận\s+diện|khắc\s+phục|rút\s+gọn|quy\s+đồng|ước\s+lượng|giải\s+bài\s+toán|giải\s+hệ|giải\s+phương\s+trình)\b)/i;

  for (const part of primaryParts) {
    const subParts = part
      .split(verbSplitRegex)
      .map((sp) => sp.trim())
      .filter((sp) => sp.length >= 12);

    if (subParts.length > 1) {
      for (const sp of subParts) {
        const cap = sp.charAt(0).toUpperCase() + sp.slice(1);
        finalOutcomes.push(cap.endsWith('.') ? cap : `${cap}.`);
      }
    } else {
      const cap = part.charAt(0).toUpperCase() + part.slice(1);
      finalOutcomes.push(cap.endsWith('.') ? cap : `${cap}.`);
    }
  }

  // Khử trùng lặp
  const unique = Array.from(new Set(finalOutcomes));
  return unique.length > 0
    ? unique
    : [
        cleaned.charAt(0).toUpperCase() +
          cleaned.slice(1) +
          (cleaned.endsWith('.') ? '' : '.'),
      ];
}

const KHTN6_LESSONS: Omit<
  SelectableMatrixLesson,
  'id' | 'chapterCode' | 'learningOutcomeCode'
>[] = [
  // HỌC KÌ 1 (Bài 1 -> Bài 29)
  {
    semester: 'HK1',
    lessonName: 'Bài 1. Giới thiệu về Khoa học tự nhiên',
    periodsCount: 2,
    chapterTitle: 'Mở đầu về Khoa học tự nhiên',
    learningOutcomeText: 'Nêu được khái niệm Khoa học tự nhiên và vai trò của Khoa học tự nhiên trong cuộc sống.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 2. An toàn trong phòng thực hành',
    periodsCount: 2,
    chapterTitle: 'Mở đầu về Khoa học tự nhiên',
    learningOutcomeText: 'Trình bày được quy định an toàn và phân biệt được các kí hiệu cảnh báo trong phòng thực hành.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 3. Sử dụng kính lúp',
    periodsCount: 1,
    chapterTitle: 'Mở đầu về Khoa học tự nhiên',
    learningOutcomeText: 'Mô tả được cấu tạo và sử dụng được kính lúp để quan sát vật nhỏ.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 4. Sử dụng kính hiển vi quang học',
    periodsCount: 2,
    chapterTitle: 'Mở đầu về Khoa học tự nhiên',
    learningOutcomeText: 'Nhận biết các bộ phận và hướng dẫn sử dụng kính hiển vi quang học đúng quy trình.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 5. Đo chiều dài',
    periodsCount: 3,
    chapterTitle: 'Các phép đo',
    learningOutcomeText: 'Lựa chọn thước đo phù hợp và thực hiện đúng thao tác đo chiều dài, đổi đơn vị đo.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 6. Đo khối lượng',
    periodsCount: 2,
    chapterTitle: 'Các phép đo',
    learningOutcomeText: 'Sử dụng cân để đo khối lượng của vật và nêu được đơn vị đo khối lượng chuẩn.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 7. Đo thời gian',
    periodsCount: 2,
    chapterTitle: 'Các phép đo',
    learningOutcomeText: 'Thực hiện đo thời gian bằng đồng hồ và khắc phục các sai số thường gặp.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 8. Đo nhiệt độ',
    periodsCount: 3,
    chapterTitle: 'Các phép đo',
    learningOutcomeText: 'Nêu được nguyên lí hoạt động của nhiệt kế và đo nhiệt độ theo thang Celsius.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 9. Sự đa dạng của chất',
    periodsCount: 2,
    chapterTitle: 'Các thể của chất',
    learningOutcomeText: 'Phân biệt được vật thể tự nhiên, vật thể nhân tạo, vật hữu sinh, vật vô sinh và tính chất của chất.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 10. Các thể của chất và sự chuyển thể',
    periodsCount: 2,
    chapterTitle: 'Các thể của chất',
    learningOutcomeText: 'So sánh đặc điểm 3 thể rắn, lỏng, khí và giải thích các quá trình nóng chảy, đông đặc, bay hơi, ngưng tụ.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 11. Oxygen. Không khí',
    periodsCount: 3,
    chapterTitle: 'Oxygen và không khí',
    learningOutcomeText: 'Nêu được tính chất của oxygen, thành phần phần trăm các khí trong không khí và biện pháp bảo vệ môi trường không khí.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 12. Một số vật liệu',
    periodsCount: 2,
    chapterTitle: 'Một số vật liệu, nguyên liệu, nhiên liệu, lương thực – thực phẩm',
    learningOutcomeText: 'Trình bày tính chất và ứng dụng của một số vật liệu thông dụng (kim loại, nhựa, gỗ, cao su, thủy tinh, gốm).',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 13. Một số nguyên liệu',
    periodsCount: 2,
    chapterTitle: 'Một số vật liệu, nguyên liệu, nhiên liệu, lương thực – thực phẩm',
    learningOutcomeText: 'Nêu được tính chất và cách khai thác, sử dụng an toàn, hiệu quả một số nguyên liệu tự nhiên.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 14. Một số nhiên liệu',
    periodsCount: 2,
    chapterTitle: 'Một số vật liệu, nguyên liệu, nhiên liệu, lương thực – thực phẩm',
    learningOutcomeText: 'Trình bày được tính chất, ứng dụng của nhiên liệu rắn, lỏng, khí và cách sử dụng nhiên liệu an toàn, tiết kiệm.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 15. Một số lương thực, thực phẩm',
    periodsCount: 2,
    chapterTitle: 'Một số vật liệu, nguyên liệu, nhiên liệu, lương thực – thực phẩm',
    learningOutcomeText: 'Nhận biết các nhóm chất dinh dưỡng trong lương thực, thực phẩm và cách bảo quản thực phẩm an toàn.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 16. Hỗn hợp các chất',
    periodsCount: 3,
    chapterTitle: 'Chất tinh khiết – Hỗn hợp',
    learningOutcomeText: 'Phân biệt được chất tinh khiết và hỗn hợp, dung dịch, huyền phù, nhũ tương.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 17. Tách chất khỏi hỗn hợp',
    periodsCount: 3,
    chapterTitle: 'Chất tinh khiết – Hỗn hợp',
    learningOutcomeText: 'Vận dụng các phương pháp lọc, cô cạn, chiết để tách các chất ra khỏi hỗn hợp.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 18. Tế bào – Đơn vị cơ bản của sự sống',
    periodsCount: 1,
    chapterTitle: 'Tế bào – Đơn vị cơ sở của sự sống',
    learningOutcomeText: 'Nêu được khái niệm tế bào, hình dạng và kích thước đa dạng của các loại tế bào.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 19. Cấu tạo và chức năng các thành phần của tế bào',
    periodsCount: 2,
    chapterTitle: 'Tế bào – Đơn vị cơ sở của sự sống',
    learningOutcomeText: 'Phân biệt được tế bào nhân sơ và nhân thực; tế bào thực vật và tế bào động vật.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 20. Sự lớn lên và sinh sản của tế bào',
    periodsCount: 2,
    chapterTitle: 'Tế bào – Đơn vị cơ sở của sự sống',
    learningOutcomeText: 'Trình bày quá trình lớn lên, phân chia của tế bào và ý nghĩa đối với sự sinh trưởng của sinh vật.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 21. Thực hành: Quan sát và phân biệt một số loại tế bào',
    periodsCount: 1,
    chapterTitle: 'Tế bào – Đơn vị cơ sở của sự sống',
    learningOutcomeText: 'Làm được tiêu bản và quan sát tế bào biểu bì vảy hành, tế bào thịt quả cà chua dưới kính hiển vi.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 22. Cơ thể sinh vật',
    periodsCount: 3,
    chapterTitle: 'Từ tế bào đến cơ thể',
    learningOutcomeText: 'Nhận biết các quá trình sống cơ bản của cơ thể và phân biệt cơ thể đơn bào với cơ thể đa bào.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 23. Tổ chức cơ thể đa bào',
    periodsCount: 4,
    chapterTitle: 'Từ tế bào đến cơ thể',
    learningOutcomeText: 'Mô tả được các cấp độ tổ chức trong cơ thể đa bào: Tế bào – Mô – Cơ quan – Hệ cơ quan – Cơ thể.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 24. Thực hành: Quan sát và mô tả cơ thể đơn bào, cơ thể đa bào',
    periodsCount: 3,
    chapterTitle: 'Từ tế bào đến cơ thể',
    learningOutcomeText: 'Quan sát, vẽ và mô tả cấu tạo cơ thể trùng roi, trùng giày và các cơ quan của cây xanh.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 25. Hệ thống phân loại sinh vật',
    periodsCount: 3,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Nêu được các bậc phân loại sinh vật từ thấp đến cao và đặc điểm của 5 giới sinh vật.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 26. Khoá lưỡng phân',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Biết cách xây dựng và sử dụng khoá lưỡng phân để phân loại một nhóm sinh vật.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 27. Vi khuẩn',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Mô tả hình dạng, cấu tạo của vi khuẩn; nêu được vai trò của vi khuẩn và cách phòng bệnh do vi khuẩn gây ra.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 28. Thực hành: Làm sữa chua và quan sát vi khuẩn',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Giải thích cơ sở khoa học và thực hiện quy trình làm sữa chua lên men lactic.',
  },
  {
    semester: 'HK1',
    lessonName: 'Bài 29. Virus',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Nêu được đặc điểm cấu tạo của virus, tác hại và các biện pháp phòng chống bệnh do virus.',
  },

  // HỌC KÌ 2 (Bài 30 -> Bài 55)
  {
    semester: 'HK2',
    lessonName: 'Bài 30. Nguyên sinh vật',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Nhận biết sự đa dạng, vai trò của nguyên sinh vật và cách phòng bệnh sốt rét, kiết lị.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 31. Thực hành: Quan sát nguyên sinh vật',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Quan sát và nhận biết trùng giày, trùng biến hình, tảo lục dưới kính hiển vi.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 32. Nấm',
    periodsCount: 3,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Phân biệt nấm đơn bào, đa bào, nấm đảm, nấm túi; nêu vai trò của nấm và cách phòng bệnh do nấm.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 33. Thực hành: Quan sát các loại nấm',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Quan sát hình thái nấm mốc, nấm rơm, nấm kim châm bằng kính lúp.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 34. Thực vật',
    periodsCount: 4,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Phân biệt các nhóm thực vật: Rêu, Dương xỉ, Hạt trần, Hạt kín và vai trò của thực vật.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 35. Thực hành: Quan sát và phân biệt một số nhóm thực vật',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Nhận dạng và phân loại mẫu vật đại diện của Rêu, Dương xỉ, Hạt trần, Hạt kín.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 36. Động vật',
    periodsCount: 4,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Phân biệt động vật không xương sống và động vật có xương sống (Cá, Lưỡng cư, Bò sát, Chim, Thú).',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 37. Thực hành: Quan sát và nhận biết một số nhóm động vật ngoài thiên nhiên',
    periodsCount: 2,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Quan sát, ghi chép và phân loại các loài động vật bắt gặp ngoài thiên nhiên.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 38. Đa dạng sinh học',
    periodsCount: 3,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Nêu được vai trò của đa dạng sinh học, nguyên nhân suy giảm và các biện pháp bảo tồn đa dạng sinh học.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 39. Tìm hiểu sinh vật ngoài thiên nhiên',
    periodsCount: 3,
    chapterTitle: 'Đa dạng thế giới sống',
    learningOutcomeText: 'Thực hành làm bộ sưu tập ảnh/mẫu vật và phân loại sinh vật ngoài thiên nhiên.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 40. Lực là gì?',
    periodsCount: 3,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Nêu được khái niệm lực và các tác dụng của lực (làm biến đổi chuyển động, làm biến dạng vật).',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 41. Biểu diễn lực',
    periodsCount: 2,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Nêu được đơn vị lực (N), dụng cụ đo lực (lực kế) và biểu diễn được lực bằng mũi tên.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 42. Biến dạng của lò xo',
    periodsCount: 2,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Thực hiện thí nghiệm chứng minh độ dãn của lò xo tỉ lệ với khối lượng vật treo.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 43. Trọng lượng, lực hấp dẫn',
    periodsCount: 3,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Phân biệt khối lượng và trọng lượng; vận dụng công thức P = 10.m.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 44. Lực ma sát',
    periodsCount: 3,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Phân biệt ma sát trượt, ma sát nghỉ; nêu tác dụng có lợi, có hại của lực ma sát trong giao thông và đời sống.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 45. Lực cản của nước',
    periodsCount: 2,
    chapterTitle: 'Lực trong đời sống',
    learningOutcomeText: 'Nhận biết lực cản của nước phụ thuộc vào diện tích mặt cản và hình dạng vật.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 46. Năng lượng và sự truyền năng lượng',
    periodsCount: 2,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Nhận biết mọi biến đổi trong tự nhiên đều cần năng lượng và sự truyền năng lượng giữa các vật.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 47. Một số dạng năng lượng',
    periodsCount: 2,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Nhận diện các dạng năng lượng: động năng, thế năng, nhiệt năng, quang năng, điện năng, hóa năng.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 48. Sự chuyển hoá năng lượng',
    periodsCount: 2,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Phát biểu định luật bảo toàn năng lượng và lấy ví dụ về sự chuyển hoá giữa các dạng năng lượng.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 49. Năng lượng hao phí',
    periodsCount: 1,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Nhận biết năng lượng có ích và năng lượng hao phí khi sử dụng máy móc, thiết bị điện.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 50. Năng lượng tái tạo',
    periodsCount: 1,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Phân biệt nguồn năng lượng tái tạo (mặt trời, gió, nước) và năng lượng không tái tạo (than đá, dầu mỏ).',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 51. Tiết kiệm năng lượng',
    periodsCount: 2,
    chapterTitle: 'Năng lượng và cuộc sống',
    learningOutcomeText: 'Đề xuất và thực hiện các biện pháp tiết kiệm năng lượng ở gia đình và nhà trường.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 52. Chuyển động nhìn thấy của Mặt Trời. Thiên thể',
    periodsCount: 3,
    chapterTitle: 'Trái Đất và bầu trời',
    learningOutcomeText: 'Giải thích chuyển động nhìn thấy của Mặt Trời từ Đông sang Tây do sự tự quay của Trái Đất.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 53. Mặt Trăng',
    periodsCount: 2,
    chapterTitle: 'Trái Đất và bầu trời',
    learningOutcomeText: 'Giải thích các pha nhìn thấy của Mặt Trăng trong tháng âm lịch.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 54. Hệ Mặt Trời',
    periodsCount: 3,
    chapterTitle: 'Trái Đất và bầu trời',
    learningOutcomeText: 'Mô tả cấu trúc Hệ Mặt Trời và thứ tự 8 hành tinh quay quanh Mặt Trời.',
  },
  {
    semester: 'HK2',
    lessonName: 'Bài 55. Ngân Hà',
    periodsCount: 2,
    chapterTitle: 'Trái Đất và bầu trời',
    learningOutcomeText: 'Nêu được khái niệm Ngân Hà và vị trí của Hệ Mặt Trời trong dải Ngân Hà.',
  },
];

// Danh mục bài học Toán 6 (Bộ sách Kết nối tri thức)
const TOAN6_LESSONS: Omit<
  SelectableMatrixLesson,
  'id' | 'chapterCode' | 'learningOutcomeCode'
>[] = [
  { semester: 'HK1', lessonName: 'Bài 1. Tập hợp', periodsCount: 2, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Nhận biết tập hợp, phần tử của tập hợp và các cách mô tả một tập hợp.' },
  { semester: 'HK1', lessonName: 'Bài 2. Cách ghi số tự nhiên', periodsCount: 2, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Nhận biết hệ thập phân, đọc và viết số La Mã từ 1 đến 30.' },
  { semester: 'HK1', lessonName: 'Bài 3. Thứ tự trong tập hợp các số tự nhiên', periodsCount: 2, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'So sánh hai số tự nhiên và biểu diễn số tự nhiên trên tia số.' },
  { semester: 'HK1', lessonName: 'Bài 4. Phép cộng và phép trừ số tự nhiên', periodsCount: 2, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Vận dụng tính chất giao hoán, kết hợp để tính nhẩm, tính hợp lí.' },
  { semester: 'HK1', lessonName: 'Bài 5. Phép nhân và phép chia số tự nhiên', periodsCount: 3, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Thực hiện phép nhân, phép chia hết và phép chia có dư với số tự nhiên.' },
  { semester: 'HK1', lessonName: 'Bài 6. Lũy thừa với số mũ tự nhiên', periodsCount: 3, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Thực hiện phép nhân và phép chia hai lũy thừa cùng cơ số.' },
  { semester: 'HK1', lessonName: 'Bài 7. Thứ tự thực hiện các phép tính', periodsCount: 2, chapterTitle: 'Chương I. Tập hợp các số tự nhiên', learningOutcomeText: 'Vận dụng đúng quy tắc thứ tự thực hiện phép tính đối với biểu thức có dấu ngoặc và không có dấu ngoặc.' },
  { semester: 'HK1', lessonName: 'Bài 8. Quan hệ chia hết và tính chất', periodsCount: 2, chapterTitle: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', learningOutcomeText: 'Nhận biết ước và bội, vận dụng tính chất chia hết của một tổng.' },
  { semester: 'HK1', lessonName: 'Bài 9. Dấu hiệu chia hết', periodsCount: 3, chapterTitle: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', learningOutcomeText: 'Vận dụng dấu hiệu chia hết cho 2, 5, 3, 9 để giải toán.' },
  { semester: 'HK1', lessonName: 'Bài 10. Số nguyên tố', periodsCount: 3, chapterTitle: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', learningOutcomeText: 'Phân biệt số nguyên tố, hợp số và phân tích một số ra thừa số nguyên tố.' },
  { semester: 'HK1', lessonName: 'Bài 11. Ước chung. Ước chung lớn nhất', periodsCount: 3, chapterTitle: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', learningOutcomeText: 'Tìm ƯCLN của hai hay nhiều số và vận dụng rút gọn phân số, giải toán thực tiễn.' },
  { semester: 'HK1', lessonName: 'Bài 12. Bội chung. Bội chung nhỏ nhất', periodsCount: 3, chapterTitle: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', learningOutcomeText: 'Tìm BCNN của hai hay nhiều số và vận dụng quy đồng mẫu số, giải toán thực tiễn.' },
  { semester: 'HK1', lessonName: 'Bài 13. Tập hợp các số nguyên', periodsCount: 2, chapterTitle: 'Chương III. Số nguyên', learningOutcomeText: 'Nhận biết số nguyên âm, tập hợp Z và so sánh hai số nguyên.' },
  { semester: 'HK1', lessonName: 'Bài 14. Phép cộng và phép trừ số nguyên', periodsCount: 4, chapterTitle: 'Chương III. Số nguyên', learningOutcomeText: 'Thực hiện thành thạo phép cộng, phép trừ hai số nguyên.' },
  { semester: 'HK1', lessonName: 'Bài 15. Quy tắc dấu ngoặc', periodsCount: 2, chapterTitle: 'Chương III. Số nguyên', learningOutcomeText: 'Áp dụng quy tắc dấu ngoặc để tính tổng đại số nhanh, hợp lí.' },
  { semester: 'HK1', lessonName: 'Bài 16. Phép nhân số nguyên', periodsCount: 3, chapterTitle: 'Chương III. Số nguyên', learningOutcomeText: 'Thực hiện phép nhân hai số nguyên cùng dấu, khác dấu và vận dụng tính chất phép nhân.' },
  { semester: 'HK1', lessonName: 'Bài 17. Phép chia hết. Ước và bội của một số nguyên', periodsCount: 2, chapterTitle: 'Chương III. Số nguyên', learningOutcomeText: 'Thực hiện phép chia hết hai số nguyên và tìm ước, bội của một số nguyên.' },
  { semester: 'HK1', lessonName: 'Bài 18. Hình tam giác đều. Hình vuông. Hình lục giác đều', periodsCount: 3, chapterTitle: 'Chương IV. Một số hình phẳng trong thực tiễn', learningOutcomeText: 'Nhận dạng và mô tả đặc điểm cạnh, góc, đường chéo của tam giác đều, hình vuông, lục giác đều.' },
  { semester: 'HK1', lessonName: 'Bài 19. Hình chữ nhật. Hình thoi. Hình bình hành. Hình thang cân', periodsCount: 3, chapterTitle: 'Chương IV. Một số hình phẳng trong thực tiễn', learningOutcomeText: 'Nhận biết và mô tả các yếu tố cơ bản của hình chữ nhật, hình thoi, hình bình hành, hình thang cân.' },
  { semester: 'HK1', lessonName: 'Bài 20. Chu vi và diện tích của một số tứ giác đã học', periodsCount: 4, chapterTitle: 'Chương IV. Một số hình phẳng trong thực tiễn', learningOutcomeText: 'Tính được chu vi và diện tích các hình phẳng gắn với bài toán thực tế.' },
  { semester: 'HK1', lessonName: 'Bài 21. Hình có trục đối xứng', periodsCount: 2, chapterTitle: 'Chương V. Tính đối xứng của hình phẳng trong tự nhiên', learningOutcomeText: 'Nhận biết hình có trục đối xứng và xác định trục đối xứng của hình phẳng.' },
  { semester: 'HK1', lessonName: 'Bài 22. Hình có tâm đối xứng', periodsCount: 2, chapterTitle: 'Chương V. Tính đối xứng của hình phẳng trong tự nhiên', learningOutcomeText: 'Nhận biết hình có tâm đối xứng trong hình học và trong tự nhiên.' },
  // HỌC KÌ 2
  { semester: 'HK2', lessonName: 'Bài 23. Mở rộng phân số. Phân số bằng nhau', periodsCount: 2, chapterTitle: 'Chương VI. Phân số', learningOutcomeText: 'Nhận biết phân số với tử và mẫu là số nguyên; hai phân số bằng nhau.' },
  { semester: 'HK2', lessonName: 'Bài 24. So sánh phân số. Hỗn số dương', periodsCount: 3, chapterTitle: 'Chương VI. Phân số', learningOutcomeText: 'Quy đồng mẫu nhiều phân số, so sánh phân số và đổi hỗn số ra phân số.' },
  { semester: 'HK2', lessonName: 'Bài 25. Phép cộng và phép trừ phân số', periodsCount: 3, chapterTitle: 'Chương VI. Phân số', learningOutcomeText: 'Thực hiện phép cộng, trừ phân số và vận dụng tính chất phép cộng phân số.' },
  { semester: 'HK2', lessonName: 'Bài 26. Phép nhân và phép chia phân số', periodsCount: 3, chapterTitle: 'Chương VI. Phân số', learningOutcomeText: 'Thực hiện phép nhân, chia phân số và tính giá trị biểu thức phân số.' },
  { semester: 'HK2', lessonName: 'Bài 27. Hai bài toán về phân số', periodsCount: 2, chapterTitle: 'Chương VI. Phân số', learningOutcomeText: 'Giải bài toán tìm giá trị phân số của một số cho trước và tìm một số biết giá trị phân số của nó.' },
  { semester: 'HK2', lessonName: 'Bài 28. Số thập phân', periodsCount: 2, chapterTitle: 'Chương VII. Số thập phân', learningOutcomeText: 'Nhận biết số thập phân âm, số đối và so sánh hai số thập phân.' },
  { semester: 'HK2', lessonName: 'Bài 29. Tính toán với số thập phân', periodsCount: 4, chapterTitle: 'Chương VII. Số thập phân', learningOutcomeText: 'Thực hiện cộng, trừ, nhân, chia số thập phân.' },
  { semester: 'HK2', lessonName: 'Bài 30. Làm tròn và ước lượng', periodsCount: 2, chapterTitle: 'Chương VII. Số thập phân', learningOutcomeText: 'Làm tròn số thập phân và ước lượng kết quả phép tính.' },
  { semester: 'HK2', lessonName: 'Bài 31. Một số bài toán về tỉ số và tỉ số phần trăm', periodsCount: 3, chapterTitle: 'Chương VII. Số thập phân', learningOutcomeText: 'Giải các bài toán thực tiễn về tỉ số phần trăm, lãi suất, giảm giá.' },
  { semester: 'HK2', lessonName: 'Bài 32. Điểm và đường thẳng', periodsCount: 3, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Nhận biết điểm thuộc đường thẳng, ba điểm thẳng hàng, hai đường thẳng cắt nhau, song song.' },
  { semester: 'HK2', lessonName: 'Bài 33. Điểm nằm giữa hai điểm. Tia', periodsCount: 2, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Nhận biết điểm nằm giữa hai điểm, tia và hai tia đối nhau.' },
  { semester: 'HK2', lessonName: 'Bài 34. Đoạn thẳng. Độ dài đoạn thẳng', periodsCount: 2, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Đo và tính độ dài đoạn thẳng, so sánh hai đoạn thẳng.' },
  { semester: 'HK2', lessonName: 'Bài 35. Trung điểm của đoạn thẳng', periodsCount: 2, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Xác định trung điểm của đoạn thẳng và tính độ dài đoạn thẳng.' },
  { semester: 'HK2', lessonName: 'Bài 36. Góc', periodsCount: 2, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Nhận biết đỉnh, cạnh của góc và điểm trong của góc.' },
  { semester: 'HK2', lessonName: 'Bài 37. Số đo góc', periodsCount: 3, chapterTitle: 'Chương VIII. Những hình học cơ bản', learningOutcomeText: 'Đo góc và phân biệt góc vuông, góc nhọn, góc tù, góc bẹt.' },
  { semester: 'HK2', lessonName: 'Bài 38. Dữ liệu và thu thập dữ liệu', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Thu thập, phân loại dữ liệu và kiểm tra tính hợp lí của dữ liệu.' },
  { semester: 'HK2', lessonName: 'Bài 39. Bảng thống kê và biểu đồ tranh', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Đọc và lập bảng thống kê, biểu đồ tranh.' },
  { semester: 'HK2', lessonName: 'Bài 40. Biểu đồ cột', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Vẽ và phân tích dữ liệu từ biểu đồ cột.' },
  { semester: 'HK2', lessonName: 'Bài 41. Biểu đồ cột kép', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Đọc và so sánh số liệu trên biểu đồ cột kép.' },
  { semester: 'HK2', lessonName: 'Bài 42. Kết quả có thể và sự kiện trong trò chơi, thí nghiệm', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Liệt kê các kết quả có thể và nhận biết sự kiện có thể xảy ra.' },
  { semester: 'HK2', lessonName: 'Bài 43. Xác suất thực nghiệm', periodsCount: 2, chapterTitle: 'Chương IX. Dữ liệu và xác suất thực nghiệm', learningOutcomeText: 'Tính xác suất thực nghiệm của một sự kiện qua phép thử lặp lại.' },
];

/**
 * Lấy danh sách "Bài sẽ kiểm tra" phân theo Học kì 1 và Học kì 2 cho Cấp học, Khối lớp và Môn học đang chọn.
 * Ưu tiên trích xuất từ CSDL Chương trình Giáo dục (đặc biệt đầy đủ 100% cho 6 môn Khối 4 từ KHGD nhà trường),
 * và bổ sung danh mục chuẩn cho KHTN 6 (55 bài như ảnh mẫu), Toán 6, v.v.
 */
export interface MatrixChapterGroup {
  chapterKey: string;
  semester: 'HK1' | 'HK2';
  chapterCode: string;
  chapterTitle: string;
  totalPeriods: number;
  lessons: SelectableMatrixLesson[];
}

export function cleanSingleTopicOrChapterTitle(raw: string): string {
  let s = (raw || '').trim();
  if (!s) return '';

  // Loại bỏ các cụm Kiểm tra định kì / Đánh giá / Ôn tập học kì ở cuối chuỗi (kể cả viết tắt KT, ĐG, HKI, HKII)
  s = s
    .replace(
      /\s*(?:&|;|\+|và|,)\s*(?:Ôn tập\s*(?:&|và|,)?\s*)?(?:Kiểm tra|Đánh giá|KT|ĐG|Thực hành kĩ năng)\s*(?:giữa|cuối|định kì|học kì|HKI{1,2}|HK[12])[^;]*(?:\([^)]*\))*\s*$/gi,
      ''
    )
    .replace(
      /\s*(?:&|;|\+|và|,)\s*Ôn tập\s+(?:giữa|cuối|học kì|HKI{0,2}|HK[12]?|cuối năm)[^;]*(?:\([^)]*\))*\s*$/gi,
      ''
    )
    .replace(/,\s*Review\s+\d+(?:\s*&\s*Kiểm tra.*)?$/gi, '')
    .trim();

  // Loại bỏ các ghi chú (tiếp), (tiếp theo), (HKI), (HKII), (HK1), (HK2) nằm giữa tiền tố Chương/Chủ đề và dấu `:`
  s = s.replace(
    /^((?:Phân môn\s+[^:–-]+\s*[-–]\s*)?(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme|Bài)\s+[IVXLCDM0-9A-Za-z]+)\s*\(\s*(?:tiếp(?:\s+theo)?|HKI{1,2}|HK[12]|Học kì\s*[I12]+)\s*\)\s*([.:\-–])/gi,
    '$1$2'
  );

  // Loại bỏ các ghi chú số tiết / tuần / phạm vi bài / (HKI – 27 tiết) / (tiếp) ở cuối chuỗi (kể cả lặp nhiều lần hoặc thiếu ngoặc đóng)
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s
      .replace(
        /\s*\(\s*(?:\d+\s*(?:tiết|t)[^)]*|Tuần\s+\d+[^)]*|Tiết\s+\d+[^)]*|(?:Tiết học đầu tiên\s*&\s*)?Bài\s+\d+\s*[-–]\s*Bài\s+\d+[^)]*|(?:HKI{1,2}|HK[12]|Học kì\s*[I12]+)(?:\s*[-–,]\s*[^)]*)?|tiếp(?:\s+theo)?)\s*\)?\s*$/gi,
        ''
      )
      .trim();
  }

  // Nếu chuỗi có dạng "Chủ đề 3: Bài 5. Ứng xử trên mạng" -> rút gọn thành "Chủ đề 3: Ứng xử trên mạng"
  s = s.replace(
    /^((?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit)\s+[^:.–-]+?)\s*[.:\-–]\s*Bài\s+\d+[a-z]?\s*[.:\-–]\s*(.+)$/i,
    '$1: $2'
  );

  return s.replace(/\s{2,}/g, ' ').trim();
}

export function extractCleanTopicTitles(rawChapterOrTopic: string): string[] {
  const raw = (rawChapterOrTopic || '').trim();
  if (!raw) return [];

  // Trường hợp 0: "GDCD 6 – Học kì I: Bài 1 đến Bài 6 (A, B, C...)" hoặc "... Chủ đề 1 đến Chủ đề 5 (A, B, C...)"
  const rangeParenMatch = raw.match(
    /^(?:[^:]+:\s*)?(Bài|Chủ đề)\s+(\d+)\s+đến\s+(?:Bài|Chủ đề)?\s*(\d+)\s*\(([^)]+)\)\s*$/i
  );
  if (rangeParenMatch) {
    const prefixWord = rangeParenMatch[1].trim();
    const startNum = parseInt(rangeParenMatch[2], 10);
    const items = rangeParenMatch[4]
      .split(/\s*,\s*/)
      .map((x) => cleanSingleTopicOrChapterTitle(x))
      .filter(Boolean);
    if (items.length > 1) {
      return items.map(
        (item, idx) => `${prefixWord} ${startNum + idx}: ${item}`
      );
    }
  }

  // Trường hợp 1: "Mĩ thuật 8 – Học kì I: Chủ đề 1 (Hình tượng...), Chủ đề 2 (...) & Chủ đề 4 (...)"
  const semHeaderMatch = raw.match(
    /^(?:Mĩ thuật|Âm nhạc|Nghệ thuật[^:]*|HĐTN[^:]*|GDĐP[^:]*|GDCD)\s+\d+\s*[-–]\s*Học kì\s+[I12V]+\s*:\s*(.+)$/i
  );
  if (semHeaderMatch) {
    const body = cleanSingleTopicOrChapterTitle(semHeaderMatch[1]);
    // Nếu body là "Chủ đề 5 (tiếp), Chủ đề 6, 7, 8, 9 (A, B, C, D, E)"
    const multiTopicParenMatch = body.match(
      /^Chủ đề\s+([\d]+(?:\s*\(tiếp\))?(?:\s*,\s*(?:Chủ đề\s*)?\d+)+)\s*\(([^)]+)\)$/i
    );
    if (multiTopicParenMatch) {
      const nums = multiTopicParenMatch[1]
        .split(/\s*,\s*/)
        .map((n) => n.replace(/^Chủ đề\s*/i, '').trim())
        .filter(Boolean);
      const titles = multiTopicParenMatch[2]
        .split(/\s*,\s*/)
        .map((t) => cleanSingleTopicOrChapterTitle(t))
        .filter(Boolean);
      if (titles.length > 1) {
        return titles.map((t, idx) =>
          nums[idx] ? `Chủ đề ${nums[idx]}: ${t}` : `Chủ đề: ${t}`
        );
      }
    }

    const subParts = body
      .split(
        /\s*;\s*|\s*,\s*(?=(?:Chủ đề|Chương|Phần|Mạch|Nghệ thuật|Địa lí|Lịch sử))|\s+&\s+(?=(?:Chủ đề|Chương|Phần|Mạch|Nghệ thuật|Địa lí|Lịch sử|Bài\s+\d+))/i
      )
      .map((p) => p.trim())
      .filter((p) => p && !/^Bài\s+\d+$/i.test(p));

    if (subParts.length > 0) {
      return subParts
        .map((sp) => {
          const parenMatch = sp.match(
            /^((?:Chủ đề|Chương|Phần|Mạch|Nghệ thuật|Địa lí\s*[-–]\s*Môi trường|Lịch sử\s*[-–]\s*Văn hóa)\s*[\dA-Za-z]*)\s*\(([^)]+)\)$/i
          );
          if (parenMatch) {
            return `${parenMatch[1].trim()}: ${parenMatch[2].trim()}`;
          }
          return cleanSingleTopicOrChapterTitle(sp);
        })
        .filter(Boolean);
    }
  }

  // Trường hợp 2: "Chủ đề 1, 2, 3 & 4: Tên 1 – Tên 2 – Tên 3 – Tên 4 (Tuần 1 – Tuần 17)"
  const multiNumDashMatch = raw.match(
    /^(?:Luyện tập tổng hợp\s*[-–]\s*)?Chủ đề\s+([\d]+(?:\s*\(tiếp\))?(?:\s*(?:,|&|và)\s*\d+)+)\s*:\s*(.+)$/i
  );
  if (multiNumDashMatch) {
    const nums = multiNumDashMatch[1]
      .split(/\s*(?:,|&|và)\s*/i)
      .map((n) => n.trim())
      .filter(Boolean);
    const cleanedBody = cleanSingleTopicOrChapterTitle(multiNumDashMatch[2]);
    const titles = cleanedBody
      .split(/\s+[–-]\s+/)
      .map((t) => cleanSingleTopicOrChapterTitle(t))
      .filter(Boolean);
    if (nums.length > 1 && titles.length === nums.length) {
      return nums.map((n, idx) => `Chủ đề ${n}: ${titles[idx]}`);
    }
    if (titles.length > 1) {
      return titles.map((t, idx) =>
        nums[idx] ? `Chủ đề ${nums[idx]}: ${t}` : t
      );
    }
  }

  // Trường hợp 3: Tách chuẩn theo `;`, `, Chủ đề/Chương...`, `(tiếp) & ...`, `& Chủ đề/Chương...`, `– Chủ đề/Chương...`
  const parts = raw
    .split(
      /\s*;\s*|\s*,\s*(?=(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme)\s+[IVXLCDM0-9A-Za-z]+)|\s*\(\s*tiếp(?:\s+theo)?\s*\)\s*&\s*|\s+(?:&|và)\s+(?=(?:Phân môn|Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme|Định hướng|Kinh tế|Văn học|Địa lí|Lịch sử|Thủ công)(?:\s|[.:\-–(]|$))|\s+[–-]\s+(?=(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme)\s+[IVXLCDM0-9A-Za-z]+)/i
    )
    .map((p) => cleanSingleTopicOrChapterTitle(p))
    .filter(
      (p) =>
        Boolean(p) &&
        !/^(?:Ôn tập|Kiểm tra|Đánh giá|Thực hành kĩ năng)(?:\s|[.:\-–(]|$)/i.test(
          p
        )
    );

  // Nếu chuỗi gốc là danh sách bài học nối bằng `;` (có các phần tử bắt đầu bằng "Bài X.")
  // và trong đó đã có các phần tử "Chủ đề ...", loại bỏ các phần tử lẻ chỉ là "Bài X..."
  const hasChuDePrefix = parts.some((p) =>
    /^(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit)(?:\s|[.:\-–(]|$)/i.test(p)
  );
  const filteredParts = hasChuDePrefix
    ? parts.filter((p) => !/^Bài\s+\d+/i.test(p))
    : parts;

  return filteredParts.length > 0 ? filteredParts : parts;
}

export function formatTopicOptionDisplay(
  topic: string,
  maxLen = 65
): string {
  const cleaned = cleanSingleTopicOrChapterTitle(topic);
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

/**
 * Tách phần tiền tố số thứ tự Chương/Chủ đề/Phần/Bài (VD: "Chương I. ", "Chủ đề 5: ", "Chủ đề: ")
 * để lấy tên cốt lõi phục vụ gom trùng và đối khớp chủ đề.
 */
function splitTopicPrefixAndCore(raw: string): {
  prefix: string;
  core: string;
} {
  const cleaned = cleanSingleTopicOrChapterTitle(raw);
  const match = cleaned.match(
    /^((?:Phân môn\s+[^:–-]+\s*[-–:]\s*)?(?:Chương|Chủ đề|Chủ điểm|Phần|Mạch|Mô đun|Unit|Theme|Bài)\s*(?:[IVXLCDM0-9]+(?:\s*(?:&|và|,)\s*[IVXLCDM0-9]+)*[a-z]?)?\s*[.:\-–]\s*)(.+)$/i
  );
  if (match && match[2].trim().length >= 3) {
    return {
      prefix: match[1].trim(),
      core: match[2].trim(),
    };
  }
  return { prefix: '', core: cleaned };
}

/**
 * Chuẩn hóa khóa định danh cốt lõi của tên Chủ đề để chống trùng lặp trong Bộ lọc Chủ đề:
 * - Bỏ tiền tố số thứ tự (Chương I / Chủ đề 5 / Bài 3 / Chủ đề:)
 * - Bỏ ghi chú (tiếp), (HKI/HKII)
 * - Không phân biệt hoa/thường, dấu câu và biến thể chính tả (kĩ/kỹ, lí/lý, hoá/hóa, mĩ/mỹ...)
 * - GIỮ NGUYÊN nội dung phân biệt trong ngoặc đơn (VD: "(có nhớ)" vs "(không nhớ)", "(Bảng tính)" vs "(Văn bản)").
 */
export function normalizeTopicCoreKey(rawTitle: string): string {
  const { core } = splitTopicPrefixAndCore(rawTitle);
  return core
    .toLowerCase()
    .replace(/\(\s*(?:tiếp(?:\s+theo)?|hki{1,2}|hk[12]|học\s+k[ìy]\s*[i12]+)\s*\)/gi, ' ')
    .replace(/\bhoá\b/g, 'hóa')
    .replace(/\bthuỷ\b/g, 'thủy')
    .replace(/\blí\b/g, 'lý')
    .replace(/\bkĩ\b/g, 'kỹ')
    .replace(/\bmĩ\b/g, 'mỹ')
    .replace(/\bkỉ\b/g, 'kỷ')
    .replace(/\bkì\b/g, 'kỳ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface TopicFilterOption {
  /** Khóa chuẩn hóa duy nhất để gắn value của <option> */
  key: string;
  /** Tên đầy đủ chuẩn hóa (dùng làm tooltip title và giá trị đại diện) */
  label: string;
  /** Tên rút gọn hiển thị trên <option> (bảo đảm không bao giờ bị trùng chữ do cắt chuỗi) */
  displayLabel: string;
  /** Danh sách các biến thể tên gốc đã được gộp vào chủ đề này */
  aliases: string[];
}

/**
 * Rà soát và gom sạch mọi chủ đề trùng tên (trùng hoa/thường, trùng kèm/không kèm "Chương X./Chủ đề Y:",
 * trùng "(tiếp)"/"(HKII)", trùng chính tả kĩ/kỹ, hoặc cùng tên cốt lõi ở nhiều số chương khác nhau)
 * thành danh sách lựa chọn Bộ lọc Chủ đề 100% duy nhất.
 */
export function buildDeduplicatedTopicOptions(
  rawTitles: string[],
  maxDisplayLen = 62
): TopicFilterOption[] {
  interface Bucket {
    key: string;
    variants: string[];
    distinctPrefixes: Set<string>;
    distinctCores: string[];
  }

  const buckets = new Map<string, Bucket>();

  for (const raw of rawTitles) {
    const cleaned = cleanSingleTopicOrChapterTitle(raw);
    if (!cleaned) continue;
    const key = normalizeTopicCoreKey(cleaned);
    if (!key) continue;

    const { prefix, core } = splitTopicPrefixAndCore(cleaned);
    const normPrefix = prefix
      .toLowerCase()
      .replace(/[.:\-–]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const existing = buckets.get(key);
    if (!existing) {
      const distinctPrefixes = new Set<string>();
      if (normPrefix) distinctPrefixes.add(normPrefix);
      buckets.set(key, {
        key,
        variants: [cleaned],
        distinctPrefixes,
        distinctCores: [core],
      });
    } else {
      if (!existing.variants.includes(cleaned)) {
        existing.variants.push(cleaned);
      }
      if (normPrefix) existing.distinctPrefixes.add(normPrefix);
      if (!existing.distinctCores.includes(core)) {
        existing.distinctCores.push(core);
      }
    }
  }

  // Chọn tên đại diện đẹp nhất cho mỗi nhóm:
  // - Nếu nhóm chỉ có 0 hoặc 1 tiền tố duy nhất (VD: "Chương I. Tập hợp các số tự nhiên" + "Tập hợp các số tự nhiên"
  //   hoặc "Chủ đề 6: Trái đất và bầu trời" + "Chủ đề 6: Trái Đất và bầu trời"):
  //   ưu tiên bản có tiền tố Chương/Chủ đề và có chữ hoa danh từ riêng chuẩn hơn (VD: "Trái Đất", "Tin học").
  // - Nếu nhóm gộp nhiều số chương/chủ đề khác nhau (VD: "Chủ đề 10: Ôn tập cuối năm", "Chủ đề 12: Ôn tập cuối năm", ...
  //   hoặc "Chủ đề 10: Phân số" + "Chương VI. Phân số"):
  //   hiển thị trực tiếp tên cốt lõi sạch ("Ôn tập cuối năm", "Phân số") để không gây hiểu nhầm số chương!
  const scoreVariantTypography = (s: string): number => {
    const upperCount = (s.match(/[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ]/g) || []).length;
    const hasDiacriticBonus = /\bTrái Đất\b|\bViệt Nam\b|\bTin học\b|\bHồ Chí Minh\b/.test(s) ? 5 : 0;
    const hasNumberedPrefix = /^(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme|Bài)\s+[IVXLCDM0-9]/i.test(s) ? 10 : 0;
    return hasNumberedPrefix + hasDiacriticBonus + Math.min(upperCount, 6) * 0.2;
  };

  const options: TopicFilterOption[] = [];
  for (const bucket of buckets.values()) {
    let chosenLabel = bucket.variants[0];
    if (bucket.distinctPrefixes.size > 1) {
      // Nhiều số chương khác nhau có cùng tên chủ đề -> dùng tên cốt lõi đẹp nhất
      const sortedCores = [...bucket.distinctCores].sort(
        (a, b) => scoreVariantTypography(b) - scoreVariantTypography(a)
      );
      chosenLabel = sortedCores[0] || bucket.variants[0];
    } else {
      const sortedVariants = [...bucket.variants].sort(
        (a, b) => scoreVariantTypography(b) - scoreVariantTypography(a)
      );
      chosenLabel = sortedVariants[0];
    }

    // Chuẩn hóa chữ cái đầu viết hoa
    if (chosenLabel) {
      chosenLabel = chosenLabel.charAt(0).toUpperCase() + chosenLabel.slice(1);
    }

    // Nếu nhãn dài có phần phụ chú trong ngoặc đơn (VD: "(Thuật toán tìm kiếm...)") bị cắt mất -> rút gọn giữa để giữ phần phân biệt
    let displayLabel = formatTopicOptionDisplay(chosenLabel, maxDisplayLen);
    if (chosenLabel.length > maxDisplayLen) {
      const parenMatch = chosenLabel.match(/\(([^)]+)\)\s*$/);
      if (parenMatch) {
        const shortParen =
          parenMatch[1].length > 24
            ? `${parenMatch[1].slice(0, 23).trim()}…`
            : parenMatch[1];
        const suffix = ` (${shortParen})`;
        const headBudget = Math.max(18, maxDisplayLen - suffix.length - 1);
        const headText = chosenLabel
          .slice(0, chosenLabel.lastIndexOf('('))
          .trim();
        displayLabel =
          headText.length > headBudget
            ? `${headText.slice(0, headBudget).trim()}…${suffix}`
            : `${headText}${suffix}`;
      }
    }

    options.push({
      key: bucket.key,
      label: chosenLabel,
      displayLabel,
      aliases: bucket.variants,
    });
  }

  // Bảo đảm KHÔNG BAO GIỜ có 2 <option> bị trùng nhau do cắt ngắn (truncation collision)
  const displayCount = new Map<string, number>();
  for (const opt of options) {
    const k = opt.displayLabel.toLowerCase();
    displayCount.set(k, (displayCount.get(k) || 0) + 1);
  }
  for (const opt of options) {
    if ((displayCount.get(opt.displayLabel.toLowerCase()) || 0) > 1) {
      opt.displayLabel = opt.label;
    }
  }

  return options.sort((a, b) =>
    a.label.localeCompare(b.label, 'vi', { numeric: true, sensitivity: 'base' })
  );
}

/**
 * Kiểm tra trường `topicTitle` của một câu hỏi có khớp với lựa chọn `TopicFilterOption` đang lọc hay không.
 */
export function doesQuestionTopicMatchOption(
  questionTopicTitle: string,
  option: TopicFilterOption
): boolean {
  const qRaw = (questionTopicTitle || '').trim();
  if (!qRaw) return false;
  const qCore = normalizeTopicCoreKey(qRaw);
  if (qCore && qCore === option.key) return true;

  const qParts = extractCleanTopicTitles(qRaw);
  for (const part of qParts) {
    if (normalizeTopicCoreKey(part) === option.key) return true;
  }

  const qLower = qRaw.toLowerCase();
  const optLabelLower = option.label.toLowerCase();
  if (qLower === optLabelLower) return true;
  if (option.aliases.some((al) => al.toLowerCase() === qLower)) return true;
  if (option.key.length >= 6 && qCore.includes(option.key)) return true;
  return false;
}

function normalizeChapterCodeAndTitle(
  rawCode: string,
  rawTitle: string,
  fallbackIndex: number
): { chapterCode: string; chapterTitle: string } {
  const trimmedTitle = cleanSingleTopicOrChapterTitle(rawTitle);
  const trimmedCode = (rawCode || '').trim();

  // Nếu tiêu đề có dạng "Chương I. Tập hợp các số tự nhiên" hoặc "Chủ đề 1: Mở đầu..." hoặc "Chủ đề 4a. Soạn thảo..."
  const prefixMatch = trimmedTitle.match(
    /^((?:Phân môn\s+[^-–:]+\s*[-–]\s*)?(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Unit|Theme)\s+[IVXLCDM0-9A-Za-z]+(?:\s*\([^)]+\))?)\s*[.:\-–]\s*(.+)$/i
  );
  if (prefixMatch) {
    return {
      chapterCode: prefixMatch[1].trim(),
      chapterTitle: cleanSingleTopicOrChapterTitle(prefixMatch[2]),
    };
  }

  // Nếu tiêu đề có dạng "Mạch Lịch sử – Văn hóa – Truyền thống" hoặc "Mô đun Lắp đặt mạng điện trong nhà (HKI)"
  const machOrModunMatch = trimmedTitle.match(
    /^((?:Mạch|Mô đun|Định hướng)\s+[^.:\-–]+)\s*[.:\-–]\s*(.+)$/i
  );
  if (machOrModunMatch) {
    return {
      chapterCode: machOrModunMatch[1].trim(),
      chapterTitle: cleanSingleTopicOrChapterTitle(machOrModunMatch[2]),
    };
  }

  // Nếu chapterCode đã có nhưng chapterTitle lặp lại chapterCode ở đầu
  if (
    trimmedCode &&
    trimmedTitle.toLowerCase().startsWith(trimmedCode.toLowerCase())
  ) {
    const stripped = trimmedTitle
      .slice(trimmedCode.length)
      .replace(/^\s*[.:\-–]\s*/, '')
      .trim();
    if (stripped) {
      return {
        chapterCode: trimmedCode,
        chapterTitle: cleanSingleTopicOrChapterTitle(stripped),
      };
    }
  }

  return {
    chapterCode: trimmedCode || `Chủ đề ${fallbackIndex}`,
    chapterTitle: trimmedTitle || trimmedCode || `Chủ đề ${fallbackIndex}`,
  };
}

/**
 * Tách một tiêu đề gộp nhiều Chủ đề / Chương (ngăn cách bởi dấu `;` hoặc `&` hoặc `–`)
 * thành danh sách từng Chủ đề / Chương đơn lẻ (Mỗi phần tử = 1 Chủ đề / Chương).
 */
export function splitCombinedChapterTitle(
  rawCode: string,
  rawChapterTitle: string
): Array<{ chapterCode: string; chapterTitle: string }> {
  const cleanTitle = (rawChapterTitle || '').trim();
  if (!cleanTitle) {
    return [normalizeChapterCodeAndTitle(rawCode, cleanTitle, 1)];
  }

  const parts = extractCleanTopicTitles(cleanTitle);

  if (parts.length <= 1) {
    return [normalizeChapterCodeAndTitle(rawCode, parts[0] || cleanTitle, 1)];
  }

  const isSemesterCode = /[-_](?:HK1|HK2|C\d)/i.test((rawCode || '').trim());
  return parts.map((part, idx) =>
    normalizeChapterCodeAndTitle(
      idx === 0 && !isSemesterCode ? rawCode : '',
      part,
      idx + 1
    )
  );
}

/**
 * Tách chuỗi theo dấu `;` hoặc `& <Tiền tố bài>` nhưng KHÔNG cắt bên trong dấu ngoặc đơn `(...)` / ngoặc vuông `[...]`.
 */
function splitTopLevelByDelimiter(
  str: string,
  allowAmpersandBeforeLesson = true
): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;
  let bracketDepth = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') {
      parenDepth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      current += ch;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      current += ch;
      continue;
    }

    if (parenDepth === 0 && bracketDepth === 0) {
      if (ch === ';') {
        const trimmedPart = current.trim();
        if (trimmedPart) parts.push(trimmedPart);
        current = '';
        continue;
      }
      if (
        allowAmpersandBeforeLesson &&
        ch === '&' &&
        i > 0 &&
        /\s/.test(str[i - 1])
      ) {
        const afterAmp = str.slice(i + 1).trimStart();
        if (
          /^(?:Chương|Chủ\s+đề|Bài|Unit|Ôn\s+tập|Kiểm\s+tra|Thực\s+hành|Luyện\s+tập|Bài\s+tập\s+cuối\s+chương)(?:\s|[.:\-–(,]|$)/i.test(
            afterAmp
          )
        ) {
          const trimmedPart = current.trim();
          if (trimmedPart) parts.push(trimmedPart);
          current = '';
          continue;
        }
      }
    }
    current += ch;
  }

  const last = current.trim();
  if (last) parts.push(last);
  return parts;
}

/**
 * Tách chuỗi gộp nhiều bài học (VD: "Bài 1. Thiết bị vào - ra (1 tiết); Bài 2. Phần mềm máy tính (2 tiết)")
 * thành từng bài học riêng lẻ kèm số tiết của từng bài.
 */
function splitLessonStringIntoIndividualLessons(
  rawLessonsBody: string,
  fallbackTotalPeriods: number
): Array<{ lessonName: string; periodsCount: number }> {
  const trimmed = (rawLessonsBody || '').trim();
  if (!trimmed) return [];

  const rawSegments = splitTopLevelByDelimiter(trimmed, true);

  const parsedSegments = rawSegments.map((seg) => {
    // Bỏ hậu tố "+ KIỂM TRA CUỐI KÌ I..." dính liền vào tên bài (VD: Mĩ thuật 6-9)
    // và xử lý gọn cụm "Ôn tập & Kiểm tra..." mà KHÔNG làm mất dấu đóng ngoặc `)` của tên bài (VD: HĐTN 6-9)
    let cleanedSeg = seg
      .replace(
        /\s*\+\s*(?:Ôn\s+tập\s*(?:&|và|,)?\s*)?Kiểm\s+tra\s+(?:giữa|cuối|định\s+k[ìy])[^()]*?(?=\s*\(|$)/gi,
        ''
      )
      .replace(
        /(?:[;,]\s*)?Ôn\s+tập\s*&\s*Kiểm\s+tra\s+(?:giữa|cuối|định\s+k[ìy])[^)]*(?=\))/gi,
        ''
      )
      .replace(
        /\s*&\s*(?:Ôn\s+tập\s*(?:,|&|và)?\s*)?Kiểm\s+tra\s+(?:giữa|cuối|định\s+k[ìy])[^()]*$/gi,
        ''
      )
      .trim();

    // Bảo toàn cân bằng ngoặc đơn nếu chuỗi nguồn thiếu dấu đóng ngoặc ở cuối
    const openParens = (cleanedSeg.match(/\(/g) || []).length;
    const closeParens = (cleanedSeg.match(/\)/g) || []).length;
    if (openParens > closeParens) {
      cleanedSeg = `${cleanedSeg.replace(/[,;\s]+$/, '')}${')'.repeat(openParens - closeParens)}`;
    }

    // Bắt số tiết ở cuối câu dạng "(2 tiết)", "(2 tiết, PPCT 5–6)", "(2t)", "- 2 tiết"
    const periodMatch =
      cleanedSeg.match(/\(\s*(\d+)\s*(?:tiết|t)(?:\s|,|[^)]*)\)\s*$/i) ||
      cleanedSeg.match(/[-–]\s*(\d+)\s*(?:tiết|t)\s*\)\s*$/i) ||
      cleanedSeg.match(/[-–]\s*(\d+)\s*(?:tiết|t)\s*$/i);

    const parsedPeriods = periodMatch ? parseInt(periodMatch[1], 10) : 0;

    let cleanLessonName = cleanedSeg
      .replace(/\s*\(\s*\d+\s*(?:tiết|t)(?:\s|,|[^)]*)\)\s*$/i, '')
      .replace(/\s*[-–]\s*\d+\s*(?:tiết|t)\s*$/i, '')
      .trim();

    // Nếu đoạn con bắt đầu bằng "Chương IV: Bài 10..." hoặc "Chủ đề 5: Bài 9..." -> rút gọn về tên Bài
    cleanLessonName = cleanLessonName.replace(
      /^(?:Chương|Chủ\s+đề)\s+[IVXLCDM0-9A-Za-z]+\s*(?:\([^)]*\))?\s*:\s*(?=Bài\s+\d+)/i,
      ''
    );

    // Nếu kết thúc bằng "(Bài X - Y tiết)" -> giữ "(Bài X)"
    cleanLessonName = cleanLessonName.replace(
      /\(\s*(Bài\s+[^)-]+?)\s*[-–]\s*\d+\s*(?:tiết|t)\s*\)$/i,
      '($1)'
    );

    const isExamOnly =
      /^(?:Ôn\s+tập\s*(?:&|và|,)?\s*)?Kiểm\s+tra\s+(?:giữa|cuối|định\s+k[ìy])/i.test(
        cleanLessonName
      ) || /^Ôn\s+tập\s+(?:giữa|cuối)\s+(?:k[ìy]|học\s+k[ìy])/i.test(cleanLessonName);

    return {
      lessonName: cleanLessonName,
      periodsCount: parsedPeriods,
      isExamOnly,
    };
  });

  // Lọc bỏ các mục chỉ là Kiểm tra giữa kì / cuối kì nếu trong Chủ đề đã có bài học thực sự
  const nonExamSegments = parsedSegments.filter(
    (s) => !s.isExamOnly && s.lessonName.length > 0
  );
  const examPeriods = parsedSegments
    .filter((s) => s.isExamOnly)
    .reduce((sum, s) => sum + (s.periodsCount || 1), 0);

  const activeSegments =
    nonExamSegments.length > 0 ? nonExamSegments : parsedSegments;

  const remainingTotalPeriods = Math.max(
    activeSegments.length,
    fallbackTotalPeriods - (nonExamSegments.length > 0 ? examPeriods : 0)
  );

  const knownPeriodsSum = activeSegments.reduce(
    (sum, s) => sum + s.periodsCount,
    0
  );
  const unknownCount = activeSegments.filter((s) => s.periodsCount <= 0).length;
  const defaultPerUnknown =
    unknownCount > 0
      ? Math.max(
          1,
          Math.round(
            Math.max(unknownCount, remainingTotalPeriods - knownPeriodsSum) /
              unknownCount
          )
        )
      : 1;

  return activeSegments.map((s) => ({
    lessonName: s.lessonName,
    periodsCount: s.periodsCount > 0 ? s.periodsCount : defaultPerUnknown,
  }));
}

// ============================================================================
// BỘ ÁNH XẠ NGỮ NGHĨA MỆNH ĐỀ YCCĐ <-> BÀI HỌC (CHỐNG LỆCH BÀI / DỒN NHÓM)
// ============================================================================

const MATCH_STOPWORDS = new Set([
  'và', 'của', 'các', 'một', 'số', 'về', 'trong', 'với', 'cho', 'từ', 'đến',
  'ở', 'tại', 'theo', 'bằng', 'qua', 'khi', 'để', 'là', 'có', 'được', 'những',
  'cách', 'sự', 'quá', 'trình', 'khái', 'quát', 'giới', 'thiệu', 'tìm', 'hiểu',
  'thực', 'hành', 'dự', 'án', 'bài', 'học', 'tập', 'chương', 'chủ', 'đề', 'mở',
  'đầu', 'thế', 'kỉ', 'kỷ', 'năm', 'thời', 'kì', 'kỳ', 'tổng', 'hợp', 'cơ',
  'bản', 'chung', 'mới', 'nhất', 'hai', 'ba', 'bốn', 'cuối', 'nửa', 'sau',
  'trước', 'tiếp', 'luyện', 'ôn', 'kiểm', 'tra', 'tính', 'chất', 'nhận', 'biết',
  'nêu', 'trình', 'bày', 'mô', 'tả', 'giải', 'thích', 'vận', 'dụng', 'phân',
  'biệt', 'sử', 'dạng', 'loại', 'hình', 'thành', 'phát', 'triển', 'vai', 'trò',
  'ảnh', 'hưởng', 'ý', 'nghĩa', 'nguyên', 'nhân', 'kết', 'quả', 'đặc', 'điểm',
  'nội', 'dung', 'kiến', 'thức', 'kĩ', 'kỹ', 'năng', 'thông', 'thường', 'hay',
  'hoặc', 'giữa', 'như', 'trên', 'dưới', 'vào', 'ra', 'đi', 'lại', 'làm', 'quen',
  'hoàn', 'thiện', 'định', 'dạng', 'hiện', 'phép',
  'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x',
  'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx', 'xxi',
]);

const DOMAIN_SYNONYMS: Array<[string, string[]]> = [
  ['tư bản chủ nghĩa', ['cntb']],
  ['chủ nghĩa xã hội', ['cnxh']],
  ['phương trình hóa học', ['pthh']],
  ['công thức hóa học', ['cthh']],
  ['bất phương trình', ['bpt']],
  ['hệ phương trình', ['hpt']],
  ['hằng đẳng thức', ['hđt']],
  ['chiến tranh thế giới', ['cttg']],
  ['nồng độ', ['c%', 'cm']],
  ['mol', ['đkc', 'khối lượng mol', 'thể tích mol']],
  ['mạng thông tin toàn cầu', ['www', 'website', 'trình duyệt']],
  ['thư điện tử', ['email']],
  ['trình chiếu', ['slide']],
  ['bảng tính', ['excel', 'trang tính', 'sổ tính']],
  ['văn bản', ['word', 'soạn thảo']],
  ['trung quốc', ['tần thủy hoàng', 'nhà đường', 'minh - thanh', 'minh thanh']],
  ['tây sơn', ['nguyễn huệ', 'quang trung']],
  ['ấn độ', ['gupta', 'đê-li', 'mô-gôn']],
  ['châu âu và nước mỹ', ['đại suy thoái', 'phát xít', '1929']],
  ['hệ số góc', ['đường thẳng song song', 'đường thẳng cắt nhau']],
  ['xác suất thực nghiệm', ['phép thử', 'biến cố']],
  ['phương trình quy về phương trình bậc nhất', ['phương trình tích', 'phương trình chứa ẩn ở mẫu']],
  ['bất đẳng thức', ['tính chất bất đẳng thức']],
];

function normalizeVietnameseForMatching(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/\bhoá\b/g, 'hóa')
    .replace(/\btoá\b/g, 'tóa')
    .replace(/\bthuỷ\b/g, 'thủy')
    .replace(/\blí\b/g, 'lý')
    .replace(/\bkĩ\b/g, 'kỹ')
    .replace(/\bmĩ\b/g, 'mỹ')
    .replace(/\bkỉ\b/g, 'kỷ')
    .replace(/\bkì\b/g, 'kỳ')
    .replace(/[^\p{L}\p{N}%]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLessonTitleForExactMatch(raw: string): string {
  return normalizeVietnameseForMatching(
    (raw || '')
      .replace(/\s*\(\s*\d+\s*(?:tiết|t)[^)]*\)\s*/gi, ' ')
      .replace(/\s*\[\s*chủ\s+đề\s+stem\s*\]\s*/gi, ' ')
      .replace(/\s*\(\s*t\d+(?:[-–]t?\d+)?\s*\)\s*/gi, ' ')
  );
}

function isReviewOrSummaryLesson(lessonName: string): boolean {
  const s = (lessonName || '').trim();
  return /^(?:Ôn\s+tập|Bài\s+tập\s+cuối\s+chương|Luyện\s+tập\s+chung|Tổng\s+kết\s+chương|Kiểm\s+tra)/i.test(
    s
  );
}

function extractCleanCoreLessonTitle(lessonName: string): string {
  let core = (lessonName || '').trim();
  core = core.replace(
    /^(?:(?:Phân\s+môn\s+[^:–-]+\s*[-–:]\s*)?(?:Chương|Chủ\s+đề|Phần|Mạch)\s+[IVXLCDM0-9A-Za-z]+\s*(?:\([^)]*\))?\s*[:.–-]\s*)?(?:Bài|Unit|Chủ\s+đề(?:\s+chung)?|Tiết|Phần)\s*\d*[a-zA-Z]?\s*[.:\-–]\s*/i,
    ''
  );
  core = core
    .replace(/\s*\[\s*Chủ\s+đề\s+STEM\s*\]\s*/gi, ' ')
    .replace(/\s*\(\s*t\d+(?:[-–]t?\d+)?\s*\)\s*/gi, ' ')
    .replace(/\s*\(\s*tiết\s+\d+[^)]*\)\s*/gi, ' ')
    .replace(/\s*\(\s*tiếp(?:\s+theo)?\s*\)\s*/gi, ' ')
    .replace(/\s*\(\s*\d+\s*(?:tiết|t)[^)]*\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return core || lessonName.trim();
}

interface LessonMatchProfile {
  lessonIdx: number;
  lessonName: string;
  coreTitle: string;
  normalizedCoreTitle: string;
  lessonNumber: number | null;
  unigrams: string[];
  bigrams: string[];
  synonyms: string[];
}

function buildLessonMatchProfile(
  lessonName: string,
  lessonIdx: number
): LessonMatchProfile {
  const numMatch = lessonName.match(/\b(?:Bài|Unit)\s+(\d+)\b/i);
  const lessonNumber = numMatch ? parseInt(numMatch[1], 10) : null;
  const coreTitle = extractCleanCoreLessonTitle(lessonName);
  const normalizedCoreTitle = normalizeVietnameseForMatching(coreTitle);

  const allWords = normalizedCoreTitle.split(' ').filter((w) => w.length >= 1);
  const rawWords = allWords.filter((w) => w.length >= 2);
  const unigrams = Array.from(
    new Set(rawWords.filter((w) => !MATCH_STOPWORDS.has(w)))
  );

  const bigrams: string[] = [];
  for (let i = 0; i < allWords.length - 1; i++) {
    const w1 = allWords[i];
    const w2 = allWords[i + 1];
    if (MATCH_STOPWORDS.has(w1) && MATCH_STOPWORDS.has(w2)) continue;
    bigrams.push(`${w1} ${w2}`);
  }

  const synonyms: string[] = [];
  for (const [key, alts] of DOMAIN_SYNONYMS) {
    const normKey = normalizeVietnameseForMatching(key);
    if (normalizedCoreTitle.includes(normKey)) {
      synonyms.push(...alts.map((a) => normalizeVietnameseForMatching(a)));
    }
  }

  return {
    lessonIdx,
    lessonName,
    coreTitle,
    normalizedCoreTitle,
    lessonNumber,
    unigrams,
    bigrams: Array.from(new Set(bigrams)),
    synonyms: Array.from(new Set(synonyms)),
  };
}

function scoreClauseAgainstProfile(
  clauseRaw: string,
  profile: LessonMatchProfile,
  unigramDf: Map<string, number>,
  bigramDf: Map<string, number>
): number {
  const normClause = normalizeVietnameseForMatching(clauseRaw);
  if (!normClause) return 0;

  // Kiểm tra tham chiếu đích danh "Bài X" trong mệnh đề
  const explicitBaiMatches = Array.from(
    clauseRaw.matchAll(/\bBài\s+(\d+)\b/gi)
  ).map((m) => parseInt(m[1], 10));
  if (explicitBaiMatches.length > 0 && profile.lessonNumber !== null) {
    if (explicitBaiMatches.includes(profile.lessonNumber)) {
      return 12;
    }
    return -15;
  }

  let score = 0;
  const paddedClause = ` ${normClause} `;

  // Khớp nguyên cụm tên bài cốt lõi (bỏ tiền tố "phép " để "Phép chia đa thức cho đơn thức" khớp trực tiếp "chia đa thức cho đơn thức")
  const matchTitle = profile.normalizedCoreTitle.replace(/^phép\s+/, '').trim();
  const matchTitleWordCount = matchTitle ? matchTitle.split(' ').length : 0;
  if (
    matchTitle.length >= 5 &&
    paddedClause.includes(` ${matchTitle} `)
  ) {
    // Cụm tên bài ngắn (1-2 từ như "đơn thức", "đa thức") cho điểm vừa phải để không đè bài dài hơn chứa nó ("chia đa thức cho đơn thức")
    score += matchTitleWordCount >= 3 ? 8.5 : 3.5;
  }

  // Khớp bigram đặc trưng có trọng số IDF trong nhóm
  for (const bg of profile.bigrams) {
    if (paddedClause.includes(` ${bg} `)) {
      const df = bigramDf.get(bg) || 1;
      score += 4.2 / df;
    }
  }

  // Khớp unigram đặc trưng có trọng số IDF trong nhóm
  for (const ug of profile.unigrams) {
    if (paddedClause.includes(` ${ug} `)) {
      const df = unigramDf.get(ug) || 1;
      score += 1.8 / df;
    }
  }

  // Khớp từ đồng nghĩa / ký hiệu chuyên ngành
  for (const syn of profile.synonyms) {
    if (syn.length >= 2 && paddedClause.includes(` ${syn} `)) {
      score += 3.5;
    }
  }

  return score;
}

function buildLessonFallbackOutcomes(
  lessonNameOrCore: string,
  subject?: string
): string[] {
  const coreTitle = extractCleanCoreLessonTitle(lessonNameOrCore);
  if (isReviewOrSummaryLesson(lessonNameOrCore)) {
    return [
      `Hệ thống hóa, củng cố kiến thức, kĩ năng trọng tâm của ${lessonNameOrCore.trim()}.`,
    ];
  }
  const cleanedSubject = coreTitle
    .replace(
      /^(?:Giới\s+thiệu(?:\s+về)?|Khái\s+quát(?:\s+về)?|Tìm\s+hiểu(?:\s+về)?)\s+/i,
      ''
    )
    .trim();
  const displayTopic = cleanedSubject || coreTitle;
  const subjLower = (subject || '').toLowerCase();

  if (subjLower.includes('toán')) {
    return [
      `Nhận biết, trình bày được kiến thức trọng tâm về ${displayTopic}.`,
      `Thực hiện phép tính và giải bài toán cơ bản liên quan đến ${displayTopic}.`,
    ];
  }
  if (subjLower.includes('tiếng việt') || subjLower.includes('ngữ văn')) {
    return [
      `Đọc hiểu, nhận biết được nội dung chính và chi tiết tiêu biểu của bài ${displayTopic}.`,
      `Vận dụng kiến thức bài ${displayTopic} vào luyện tập ngôn ngữ và tạo lập văn bản phù hợp.`,
    ];
  }
  if (subjLower.includes('tiếng anh') || subjLower.includes('ngoại ngữ')) {
    return [
      `Nhận biết và sử dụng được từ vựng, cấu trúc câu trọng tâm của bài ${displayTopic}.`,
      `Vận dụng kiến thức bài ${displayTopic} trong các bài tập giao tiếp và đọc, viết cơ bản.`,
    ];
  }
  if (
    subjLower.includes('khoa học') ||
    subjLower.includes('tự nhiên và xã hội')
  ) {
    return [
      `Nhận biết, trình bày được các đặc điểm, tính chất cơ bản về ${displayTopic}.`,
      `Vận dụng kiến thức về ${displayTopic} để giải thích hiện tượng và bài tập thực tiễn.`,
    ];
  }
  if (subjLower.includes('lịch sử') || subjLower.includes('địa lí')) {
    return [
      `Trình bày được các sự kiện, đặc điểm chủ yếu về ${displayTopic}.`,
    ];
  }
  if (subjLower.includes('tin học') || subjLower.includes('công nghệ')) {
    return [
      `Trình bày được kiến thức cơ bản và quy trình thực hiện liên quan đến ${displayTopic}.`,
      `Thực hành, vận dụng được kĩ năng về ${displayTopic} trong tình huống học tập.`,
    ];
  }
  return [`Trình bày được nội dung kiến thức trọng tâm về ${displayTopic}.`];
}

function buildLessonFallbackOutcome(
  coreTitle: string,
  subject?: string
): string {
  return buildLessonFallbackOutcomes(coreTitle, subject).join('; ');
}

/**
 * Tách một mệnh đề ghép nhiều ý (ngăn cách bởi dấu phẩy ngoài ngoặc hoặc động từ nhận thức)
 * NẾU VÀ CHỈ NẾU các mảnh sau tách khớp rõ ràng với >= 2 bài học KHÁC NHAU trong cùng nhóm.
 */
function splitCompoundClauseIfMatchesDistinctLessons(
  clause: string,
  profiles: LessonMatchProfile[],
  unigramDf: Map<string, number>,
  bigramDf: Map<string, number>
): string[] {
  if (profiles.length < 2) return [clause];

  const verbBoundaryRegex =
    /(?:,\s*|\s+và\s+)(?=(?:nêu|trình\s+bày|phân\s+biệt|nhận\s+biết|mô\s+tả|giải\s+thích|vận\s+dụng|thực\s+hiện|sử\s+dụng|xác\s+định|tính\s+toán|tính\s+được|tính\s+|vẽ\s+|so\s+sánh|phân\s+tích|đánh\s+giá|viết\s+|lập\s+|giải\s+|chứng\s+minh|kể\s+tên|thiết\s+lập|khảo\s+sát|chế\s+tạo|điều\s+chế)\b)/i;

  const tryEvaluateSplit = (
    segments: string[],
    prependLeadingVerb: boolean
  ): string[] | null => {
    if (segments.length < 2) return null;
    const winners = segments.map((seg) => {
      let bestIdx = -1;
      let bestScore = 0;
      for (let i = 0; i < profiles.length; i++) {
        const s = scoreClauseAgainstProfile(seg, profiles[i], unigramDf, bigramDf);
        if (s > bestScore) {
          bestScore = s;
          bestIdx = i;
        }
      }
      return { seg, bestIdx, bestScore };
    });

    const distinctMatchedLessons = new Set(
      winners.filter((w) => w.bestScore >= 1.8).map((w) => w.bestIdx)
    );
    if (distinctMatchedLessons.size < 2) return null;

    // Gộp các mảnh không khớp riêng, cặp tính từ liền kề ("tính chất vật lí, hóa học...")
    // hoặc chuỗi phép tính chưa có tân ngữ ("Thực hiện cộng, trừ, nhân đa thức...")
    const merged: Array<{ text: string; lessonIdx: number }> = [];
    for (const w of winners) {
      const prevText = merged.length > 0 ? merged[merged.length - 1].text.trim() : '';
      const isPairedAdjective =
        /vật\s+l[íy]$/i.test(prevText) && /^h[oó]a\s+học\b/i.test(w.seg.trim());
      const isBareMathOpSequence =
        /(?:^|\s|,)(?:cộng|trừ|nhân|chia)$/i.test(prevText) &&
        /^(?:cộng|trừ|nhân|chia|lũy\s+thừa)\b/i.test(w.seg.trim());
      if (
        merged.length > 0 &&
        (isPairedAdjective ||
          isBareMathOpSequence ||
          w.bestScore < 1.5 ||
          w.bestIdx === merged[merged.length - 1].lessonIdx)
      ) {
        merged[merged.length - 1].text = `${merged[merged.length - 1].text}, ${w.seg}`;
      } else {
        merged.push({ text: w.seg, lessonIdx: w.bestIdx });
      }
    }

    if (merged.length < 2) return null;

    // Không chấp nhận tách phẩy nếu tạo ra mảnh quá ngắn / chỉ là 1 danh từ riêng lẻ (VD: "Pháp")
    // hoặc mảnh kết thúc lửng bằng động từ/phép tính thiếu tân ngữ (VD: "Thực hiện cộng, trừ")
    if (
      prependLeadingVerb &&
      merged.some(
        (m) =>
          m.text.trim().length < 10 ||
          m.text.trim().split(/\s+/).length < 2 ||
          /(?:^|\s|,)(?:cộng|trừ|nhân|chia)$/i.test(m.text.trim())
      )
    ) {
      return null;
    }

    if (prependLeadingVerb) {
      // Nhận diện cụm động từ mở đầu tự nhiên (ưu tiên cụm đầy đủ như "Viết biểu thức tính", "Viết công thức cấu tạo và tính chất của")
      const leadVerbMatch = merged[0].text.match(
        /^((?:Viết\s+biểu\s+thức\s+tính|Viết\s+công\s+thức\s+cấu\s+tạo\s+và\s+tính\s+chất\s+của|Tính\s+chất(?:\s+và\s+điều\s+chế)?|Trình\s+bày|Nêu|Mô\s+tả|Giải\s+thích|Xác\s+định|Tính(?!\s+chất)|Phân\s+biệt|Nhận\s+biết|Vận\s+dụng|Sử\s+dụng|Kể\s+tên|Lập)\b(?:\s+được)?)/i
      );
      const rawLeadVerb = leadVerbMatch ? leadVerbMatch[1] : '';
      const safeLeadVerb =
        rawLeadVerb && !/^(?:Thực\s+hiện|Giải|Viết)$/i.test(rawLeadVerb)
          ? rawLeadVerb
          : 'Trình bày và vận dụng';

      const startsWithVerbRegex =
        /^(?:trình\s+bày|nêu|mô\s+tả|giải\s+thích|xác\s+định|viết|tính|phân\s+biệt|nhận\s+biết|vận\s+dụng|thực\s+hiện|sử\s+dụng|kể\s+tên|lập|giải|vẽ|so\s+sánh|phân\s+tích|đánh\s+giá|chứng\s+minh|khảo\s+sát|tạo|thiết\s+kế|điều\s+chế)\b/i;

      return merged.map((m, idx) => {
        const body = m.text.trim();
        if (idx === 0 || startsWithVerbRegex.test(body)) {
          return body;
        }
        return `${safeLeadVerb} ${body.charAt(0).toLowerCase() + body.slice(1)}`;
      });
    }

    return merged.map((m) => m.text.trim());
  };

  const splitByTopLevelComma = (text: string): string[] => {
    const commaSegments: string[] = [];
    let buf = '';
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (buf.trim()) commaSegments.push(buf.trim());
        buf = '';
        continue;
      }
      buf += ch;
    }
    if (buf.trim()) commaSegments.push(buf.trim());
    const commaEvaluated = tryEvaluateSplit(commaSegments, true);
    return commaEvaluated || [text];
  };

  // Thử 1: Tách theo động từ nhận thức, sau đó kiểm tra tách phẩy trên TỪNG mảnh con
  const verbSegments = clause
    .split(verbBoundaryRegex)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
  const verbEvaluated = tryEvaluateSplit(verbSegments, false);
  if (verbEvaluated) {
    return verbEvaluated.flatMap((piece) => splitByTopLevelComma(piece));
  }

  // Thử 2: Tách theo dấu phẩy ngoài ngoặc đơn
  return splitByTopLevelComma(clause);
}

/**
 * Tách chuỗi YCCĐ gộp theo `;`, xuống dòng hoặc dấu chấm câu ngoài ngoặc.
 */
function splitRawGroupTextIntoClauses(rawCleanedGroupText: string): string[] {
  const topSemi = splitTopLevelByDelimiter(rawCleanedGroupText, false);
  const result: string[] = [];
  for (const part of topSemi) {
    const sub = part
      .split(
        /(?:\r?\n+|\.\s+(?=[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ]))/
      )
      .map((s) => s.trim())
      .filter((s) => s.length >= 8);
    result.push(...sub);
  }
  return result;
}

/**
 * Ánh xạ chính xác các mệnh đề YCCĐ trong một cụm bài học về ĐÚNG từng bài học tương ứng.
 * Đảm bảo KHÔNG lệch vị trí bài học, KHÔNG dồn YCCĐ của bài khác sang bài này.
 */
function assignGroupOutcomesToLessons(
  individualLessons: Array<{ lessonName: string; periodsCount: number }>,
  rawCleanedGroupText: string,
  allSubjectClausesPool: string[],
  subject?: string
): string[] {
  const n = individualLessons.length;
  if (n === 0) return [];
  if (n === 1) {
    return [rawCleanedGroupText];
  }

  const assignedByIdx: string[][] = Array.from({ length: n }, () => []);
  const contentIndices: number[] = [];

  for (let i = 0; i < n; i++) {
    if (isReviewOrSummaryLesson(individualLessons[i].lessonName)) {
      assignedByIdx[i].push(
        `Hệ thống hóa, củng cố kiến thức, kĩ năng trọng tâm của ${individualLessons[i].lessonName}.`
      );
    } else {
      contentIndices.push(i);
    }
  }

  if (contentIndices.length === 0) {
    return assignedByIdx.map((arr, i) =>
      arr.length > 0
        ? arr.join('; ')
        : `Hệ thống hóa, củng cố kiến thức, kĩ năng trọng tâm của ${individualLessons[i].lessonName}.`
    );
  }

  // Nếu sau khi tách bài Ôn tập chỉ còn đúng 1 bài kiến thức -> toàn bộ YCCĐ sạch thuộc về bài đó
  if (contentIndices.length === 1) {
    if (rawCleanedGroupText) {
      assignedByIdx[contentIndices[0]].push(rawCleanedGroupText);
    }
    return assignedByIdx.map((arr, i) =>
      arr.length > 0
        ? arr.join('; ')
        : buildLessonFallbackOutcome(individualLessons[i].lessonName, subject)
    );
  }

  // Xây dựng hồ sơ từ khóa & IDF cho các bài học kiến thức trong nhóm
  const profiles: LessonMatchProfile[] = contentIndices.map((origIdx, pos) =>
    buildLessonMatchProfile(individualLessons[origIdx].lessonName, pos)
  );
  const unigramDf = new Map<string, number>();
  const bigramDf = new Map<string, number>();
  for (const p of profiles) {
    for (const u of p.unigrams) unigramDf.set(u, (unigramDf.get(u) || 0) + 1);
    for (const b of p.bigrams) bigramDf.set(b, (bigramDf.get(b) || 0) + 1);
  }

  // Bước 1: Tách rawCleanedGroupText thành các mệnh đề nguyên tử (có tách sâu nếu 1 mệnh đề ghép 2+ bài)
  const baseClauses = splitRawGroupTextIntoClauses(rawCleanedGroupText);
  const clauses: string[] = [];
  for (const bc of baseClauses) {
    const splitSubs = splitCompoundClauseIfMatchesDistinctLessons(
      bc,
      profiles,
      unigramDf,
      bigramDf
    );
    clauses.push(...splitSubs);
  }

  // Bước 2: Tính ma trận điểm ngữ nghĩa score[clauseIdx][profileIdx]
  const scores: number[][] = clauses.map((c) =>
    profiles.map((p) => scoreClauseAgainstProfile(c, p, unigramDf, bigramDf))
  );

  // Pass 1: Ánh xạ các mệnh đề có độ tin cậy ngữ nghĩa cao
  const clausePrimaryTarget: number[] = new Array(clauses.length).fill(-1);
  const assignedContent: Array<Array<{ clauseIdx: number; text: string; isPrimary: boolean }>> =
    Array.from({ length: profiles.length }, () => []);

  for (let cIdx = 0; cIdx < clauses.length; cIdx++) {
    const rowScores = scores[cIdx];
    let bestScore = -Infinity;
    let bestPos = -1;
    for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
      if (rowScores[pIdx] > bestScore) {
        bestScore = rowScores[pIdx];
        bestPos = pIdx;
      }
    }

    if (bestScore >= 1.5 && bestPos !== -1) {
      // Ưu tiên khớp vị trí 1-1 khi số mệnh đề == số bài và điểm vị trí cIdx rất sát điểm cao nhất
      if (
        clauses.length === profiles.length &&
        rowScores[cIdx] >= 1.5 &&
        rowScores[cIdx] >= bestScore * 0.85
      ) {
        assignedContent[cIdx].push({
          clauseIdx: cIdx,
          text: clauses[cIdx],
          isPrimary: true,
        });
        clausePrimaryTarget[cIdx] = cIdx;
        continue;
      }

      // Gán mệnh đề cho bài khớp nhất (và bài thứ 2 nếu mệnh đề thực sự nhắc trực tiếp cả 2 bài, VD: "Anh, Bắc Mỹ, Pháp" hoặc "cộng, trừ, nhân, chia, lũy thừa")
      const winners: number[] = [];
      const threshold = Math.max(1.5, bestScore * 0.80);
      const normClausePadded = ` ${normalizeVietnameseForMatching(clauses[cIdx])} `;
      for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
        const hasUniqueBigramHit = profiles[pIdx].bigrams.some(
          (bg) => (bigramDf.get(bg) || 1) === 1 && normClausePadded.includes(` ${bg} `)
        );
        if (
          rowScores[pIdx] >= threshold ||
          (hasUniqueBigramHit && rowScores[pIdx] >= 3.5)
        ) {
          winners.push(pIdx);
        }
      }
      const cappedWinners =
        winners.length <= 2
          ? winners
          : winners
              .sort((a, b) => rowScores[b] - rowScores[a])
              .slice(0, 2);

      for (const w of cappedWinners) {
        const hasUniqueHitForW = profiles[w].bigrams.some(
          (bg) => (bigramDf.get(bg) || 1) === 1 && normClausePadded.includes(` ${bg} `)
        );
        assignedContent[w].push({
          clauseIdx: cIdx,
          text: clauses[cIdx],
          isPrimary: w === bestPos || hasUniqueHitForW,
        });
      }
      clausePrimaryTarget[cIdx] = bestPos;
    }
  }

  // Pass 1b: Nếu 1 bài đã có mệnh đề chính (isPrimary) của riêng nó, loại bỏ mệnh đề phụ (isPrimary=false) thuộc bài khác
  // Ngoài ra, nếu một bài có ít nhất 1 mệnh đề khớp bigram/unigram riêng (df === 1), loại bỏ các mệnh đề chỉ khớp từ chung (df > 1) đã thuộc bài khác
  for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
    const hasPrimary = assignedContent[pIdx].some((a) => a.isPrimary);
    if (hasPrimary) {
      assignedContent[pIdx] = assignedContent[pIdx].filter((a) => a.isPrimary);
    }
    const prof = profiles[pIdx];
    const hasUniqueClause = assignedContent[pIdx].some((a) => {
      const padded = ` ${normalizeVietnameseForMatching(a.text)} `;
      return (
        prof.bigrams.some(
          (bg) => (bigramDf.get(bg) || 1) === 1 && padded.includes(` ${bg} `)
        ) ||
        prof.unigrams.some(
          (ug) => (unigramDf.get(ug) || 1) === 1 && padded.includes(` ${ug} `)
        )
      );
    });
    if (hasUniqueClause && assignedContent[pIdx].length > 1) {
      assignedContent[pIdx] = assignedContent[pIdx].filter((a) => {
        const padded = ` ${normalizeVietnameseForMatching(a.text)} `;
        const hitsOwnUnique =
          prof.bigrams.some(
            (bg) => (bigramDf.get(bg) || 1) === 1 && padded.includes(` ${bg} `)
          ) ||
          prof.unigrams.some(
            (ug) => (unigramDf.get(ug) || 1) === 1 && padded.includes(` ${ug} `)
          );
        return hitsOwnUnique || clausePrimaryTarget[a.clauseIdx] === pIdx;
      });
    }
  }

  // Pass 2: Điền khe đơn điệu 1-1 (VD: LS&ĐL 9: Clause 0->Bài 1, Clause 2->Bài 3, Clause 3->Bài 4 => Clause 1->Bài 2)
  const anySemanticMatch = clausePrimaryTarget.some((t) => t !== -1);
  if (!anySemanticMatch && clauses.length === profiles.length) {
    for (let i = 0; i < clauses.length; i++) {
      assignedContent[i].push({ clauseIdx: i, text: clauses[i], isPrimary: true });
      clausePrimaryTarget[i] = i;
    }
  } else {
    for (let cIdx = 0; cIdx < clauses.length; cIdx++) {
      if (clausePrimaryTarget[cIdx] !== -1) continue;
      let prevC = -1;
      let prevL = -1;
      for (let k = cIdx - 1; k >= 0; k--) {
        if (clausePrimaryTarget[k] !== -1) {
          prevC = k;
          prevL = clausePrimaryTarget[k];
          break;
        }
      }
      let nextC = clauses.length;
      let nextL = profiles.length;
      for (let k = cIdx + 1; k < clauses.length; k++) {
        if (clausePrimaryTarget[k] !== -1) {
          nextC = k;
          nextL = clausePrimaryTarget[k];
          break;
        }
      }

      if (nextC - prevC === nextL - prevL) {
        const targetL = prevL + (cIdx - prevC);
        if (
          targetL >= 0 &&
          targetL < profiles.length &&
          assignedContent[targetL].length === 0 &&
          scores[cIdx][targetL] >= 0
        ) {
          assignedContent[targetL].push({
            clauseIdx: cIdx,
            text: clauses[cIdx],
            isPrimary: true,
          });
          clausePrimaryTarget[cIdx] = targetL;
        }
      }
    }
  }

  // Pass 3: Với các bài học không có mệnh đề tương ứng trong adjustedContent của nhóm
  const singleDf = new Map<string, number>();
  for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
    if (assignedContent[pIdx].length > 0) continue;
    const prof = profiles[pIdx];
    const normKey = prof.lessonName
      .replace(/\s*\(\d+\s*tiết[^)]*\)\s*$/i, '')
      .trim()
      .toLowerCase();
    if (DETAILED_LESSON_OUTCOMES_BY_NAME[normKey]) {
      assignedContent[pIdx].push({
        clauseIdx: -1,
        text: DETAILED_LESSON_OUTCOMES_BY_NAME[normKey].join('; '),
        isPrimary: true,
      });
      continue;
    }

    // Chỉ mượn mệnh đề từ cụm khác cùng môn & lớp nếu khớp CỰC CHẮC CHẮN (>= 8.0)
    let bestPoolClause = '';
    let bestPoolScore = 0;
    for (const poolClause of allSubjectClausesPool) {
      const s = scoreClauseAgainstProfile(poolClause, prof, singleDf, singleDf);
      if (s > bestPoolScore) {
        bestPoolScore = s;
        bestPoolClause = poolClause;
      }
    }
    if (bestPoolScore >= 8.0 && bestPoolClause) {
      assignedContent[pIdx].push({
        clauseIdx: -1,
        text: bestPoolClause,
        isPrimary: true,
      });
    } else {
      assignedContent[pIdx].push({
        clauseIdx: -1,
        text: buildLessonFallbackOutcome(prof.lessonName, subject),
        isPrimary: true,
      });
    }
  }

  for (let pIdx = 0; pIdx < profiles.length; pIdx++) {
    const origIdx = contentIndices[pIdx];
    assignedByIdx[origIdx] = assignedContent[pIdx].map((a) => a.text);
  }

  return assignedByIdx.map((arr) => arr.join('; '));
}

/**
 * Lấy danh sách "Bài sẽ kiểm tra" phân theo Học kì 1 và Học kì 2 cho Cấp học, Khối lớp và Môn học đang chọn.
 * Đảm bảo mỗi bài học gắn đúng Mã Chương/Chủ đề và Tên Chương/Chủ đề đơn lẻ (1 dòng = 1 Chủ đề / Chương).
 */
export function getSelectableLessonsForMatrix(
  levelId: EducationLevelId,
  grade: GradeNumber,
  subject: string,
  topics: CurriculumTopic[]
): SelectableMatrixLesson[] {
  const subjLower = subject.toLowerCase().trim();

  // 1. Nếu là Khoa học tự nhiên Lớp 6 -> Trả về đúng 55 bài học chuẩn gom theo 11 Chủ đề
  if (
    levelId === EducationLevelId.LOWER_SECONDARY &&
    grade === 6 &&
    subjLower.includes('khoa học tự nhiên')
  ) {
    const chapterIndexMap = new Map<string, number>();
    return KHTN6_LESSONS.map((item, idx) => {
      let chapNo = chapterIndexMap.get(item.chapterTitle);
      if (!chapNo) {
        chapNo = chapterIndexMap.size + 1;
        chapterIndexMap.set(item.chapterTitle, chapNo);
      }
      const outcomesList = splitLessonOutcomes(
        item.learningOutcomeText,
        item.lessonName
      );
      return {
        ...item,
        id: `khtn6-b${idx + 1}`,
        chapterCode: `Chủ đề ${chapNo}`,
        chapterTitle: item.chapterTitle,
        learningOutcomeCode: `KHTN6-YCCĐ-${idx + 1}`,
        learningOutcomeText: outcomesList.join('\n'),
        outcomesList,
      };
    });
  }

  // 2. Nếu là Toán Lớp 6 -> Trả về 43 bài học chuẩn SGK Kết nối tri thức gom theo Chương I .. Chương IX
  if (
    levelId === EducationLevelId.LOWER_SECONDARY &&
    grade === 6 &&
    subjLower === 'toán'
  ) {
    return TOAN6_LESSONS.map((item, idx) => {
      const norm = normalizeChapterCodeAndTitle(
        '',
        item.chapterTitle,
        idx + 1
      );
      const outcomesList = splitLessonOutcomes(
        item.learningOutcomeText,
        item.lessonName
      );
      return {
        ...item,
        id: `toan6-b${idx + 1}`,
        chapterCode: norm.chapterCode,
        chapterTitle: norm.chapterTitle,
        learningOutcomeCode: `TOAN6-YCCĐ-${idx + 1}`,
        learningOutcomeText: outcomesList.join('\n'),
        outcomesList,
      };
    });
  }

  // 3. Trích xuất từ danh sách CurriculumTopic của hệ thống
  const matchingTopics = topics.filter(
    (t) =>
      t.levelId === levelId &&
      t.grade === grade &&
      (t.subject.toLowerCase() === subjLower || areSubjectNamesEquivalent(t.subject, subject))
  );

  const extracted: SelectableMatrixLesson[] = [];
  const seenLessonKey = new Set<string>();

  // Gom toàn bộ kho mệnh đề YCCĐ sạch của cùng môn học & khối lớp để hỗ trợ tra cứu bài học bị tách qua 2 học kì
  const allSubjectClausesPool: string[] = [];
  matchingTopics.forEach((t) => {
    (t.lessons || []).forEach((ls) => {
      const cleaned = cleanLearningOutcomeText(
        ls.adjustedContent || '',
        undefined,
        subject
      );
      if (cleaned) {
        allSubjectClausesPool.push(...splitRawGroupTextIntoClauses(cleaned));
      }
    });
  });

  matchingTopics.forEach((topic, topicIdx) => {
    const sem: 'HK1' | 'HK2' = topic.semester === 'HK2' ? 'HK2' : 'HK1';

    // Quan trọng: Ưu tiên phân tích topic.chapterTitle (chứa danh sách Chương / Chủ đề)
    // Không lấy topic.topicTitle trước vì ở dữ liệu 2026 topicTitle là chuỗi nối tất cả bài học.
    const splitChapters = splitCombinedChapterTitle(
      topic.chapterCode,
      topic.chapterTitle || topic.topicTitle
    );

    if (topic.lessons && topic.lessons.length > 0) {
      let globalLessonIdx = 1;

      topic.lessons.forEach((ls, lsIdx) => {
        const rawLessonStr = (ls.lessonName || '').trim();

        // Bỏ qua nếu toàn bộ dòng chỉ là Kiểm tra định kì / Ôn tập học kì
        if (
          /^(?:Ôn tập\s*(?:&|và|,)?\s*)?Kiểm tra\s+(?:giữa|cuối|định kì)/i.test(
            rawLessonStr
          ) ||
          /^Ôn tập\s+(?:và\s+)?kiểm tra\s+(?:giữa|cuối)/i.test(rawLessonStr)
        ) {
          return;
        }

        let resolvedChapter = splitChapters[0] || {
          chapterCode: topic.chapterCode || `Chủ đề ${topicIdx + 1}`,
          chapterTitle:
            topic.chapterTitle || topic.topicTitle || `Chủ đề ${topicIdx + 1}`,
        };
        let lessonsBody = rawLessonStr;

        // Trường hợp A: ls.lessonName có tiền tố "Chủ đề X:", "Chương Y:", "Mô đun...:", "Định hướng...:", "Mạch...:"
        const prefixColonMatch = rawLessonStr.match(
          /^((?:Phân môn\s+[^:–]+\s*[-–]\s*)?(?:Chương|Chủ đề|Phần|Mạch|Mô đun|Định hướng|Unit|Theme)[^:]+?)\s*:\s*(.+)$/i
        );

        if (prefixColonMatch) {
          const rawPrefix = prefixColonMatch[1].trim();
          const afterColon = prefixColonMatch[2].trim();

          // Chỉ tách nếu sau dấu `:` bắt đầu bằng "Bài ...", "Unit ...", "Chủ đề ..." hoặc có `;` ở CẤP NGOÀI NGOẶC
          const hasTopLevelSemiAfterColon =
            splitTopLevelByDelimiter(afterColon, false).length > 1;
          if (
            /^(?:Bài|Unit|Tiết|Thực hành|Chủ đề|Phần)(?:\s|[.:\-–(]|$)/i.test(
              afterColon
            ) ||
            hasTopLevelSemiAfterColon
          ) {
            lessonsBody = afterColon;

            // Đối chiếu rawPrefix (VD: "Chủ đề 1", "Chủ đề 4 (HKI)", "Chương II") với splitChapters từ topic.chapterTitle
            const cleanPrefixCore = rawPrefix
              .replace(/\s*\([^)]*\)\s*/g, '')
              .trim()
              .toLowerCase();

            const matchedFromHeader = splitChapters.find((sc) => {
              const scCodeLower = sc.chapterCode
                .replace(/\s*\([^)]*\)\s*/g, '')
                .trim()
                .toLowerCase();
              const scFullLower = `${sc.chapterCode} ${sc.chapterTitle}`.toLowerCase();
              return (
                scCodeLower === cleanPrefixCore ||
                cleanPrefixCore.startsWith(scCodeLower) ||
                scCodeLower.startsWith(cleanPrefixCore) ||
                scFullLower.includes(cleanPrefixCore)
              );
            });

            if (matchedFromHeader) {
              resolvedChapter = {
                chapterCode: matchedFromHeader.chapterCode,
                chapterTitle: matchedFromHeader.chapterTitle,
              };
            } else {
              resolvedChapter = normalizeChapterCodeAndTitle(
                '',
                rawPrefix,
                lsIdx + 1
              );
            }
          } else {
            // Ví dụ: "Chủ đề 1 (Tuần 1-4): Em với nhà trường" (HĐTN / Nghệ thuật / GDĐP) -> Toàn bộ ls là 1 Chủ đề riêng!
            resolvedChapter = {
              chapterCode: rawPrefix.replace(/\s*\([^)]*\)\s*/g, '').trim(),
              chapterTitle: afterColon
                .replace(/\s*\(\d+\s*tiết[^)]*\)\s*$/i, '')
                .trim(),
            };
            lessonsBody = afterColon;
          }
        } else if (splitChapters.length > 1) {
          // Trường hợp B: topic.chapterTitle có nhiều Chủ đề/Chương nhưng ls.lessonName không có dấu `:` ở đầu
          const totalLs = Math.max(1, topic.lessons?.length || 1);
          const mappedIdx =
            totalLs <= splitChapters.length
              ? Math.min(lsIdx, splitChapters.length - 1)
              : Math.min(
                  splitChapters.length - 1,
                  Math.floor((lsIdx * splitChapters.length) / totalLs)
                );
          const matchedByIdx = splitChapters[mappedIdx];
          if (matchedByIdx) {
            resolvedChapter = matchedByIdx;
          }
        } else if (
          (topic.lessons?.length || 0) > 1 &&
          (/[-_](?:HK1|HK2|C\d)/i.test(topic.chapterCode) ||
            splitTopLevelByDelimiter(rawLessonStr, false).length > 1)
        ) {
          // Trường hợp C: Môn học gom cả Học kì vào 1 CurriculumTopic (VD: Ngữ văn Bài 1..5, KHTN 7-9, GDCD, Lịch sử & Địa lí)
          const majorBaiMatch = rawLessonStr.match(
            /^(Bài\s+\d+|Chủ đề\s+\d+|Unit\s+\d+)\s*[.:\-–]\s*([^;(]+?)(?:\s*\(\d+\s*tiết[^)]*\))?$/i
          );
          if (majorBaiMatch) {
            resolvedChapter = {
              chapterCode: majorBaiMatch[1].trim(),
              chapterTitle: majorBaiMatch[2].trim(),
            };
          } else if (splitTopLevelByDelimiter(rawLessonStr, false).length > 1) {
            resolvedChapter = {
              chapterCode: `Chủ đề ${lsIdx + 1} (${sem})`,
              chapterTitle:
                splitChapters[lsIdx]?.chapterTitle ||
                splitTopLevelByDelimiter(rawLessonStr, false)[0]
                  .replace(/\s*\(\d+\s*tiết[^)]*\)\s*$/i, '')
                  .trim(),
            };
          }
        }

        // Đảm bảo resolvedChapter không bao giờ còn chứa tiêu đề gộp nhiều Chủ đề
        const singleSanitized = splitCombinedChapterTitle(
          resolvedChapter.chapterCode,
          resolvedChapter.chapterTitle
        )[0];
        if (singleSanitized) {
          resolvedChapter = singleSanitized;
        }

        // Tách lessonsBody thành danh sách từng bài học đơn lẻ (tôn trọng dấu ngoặc đơn)
        const individualLessons = splitLessonStringIntoIndividualLessons(
          lessonsBody,
          ls.periodsCount || 1
        );

        // Làm sạch nội dung YCCĐ của cụm bài học (đã bỏ đuôi Định hướng/Lồng ghép/AI chéo bài)
        const rawCleanedGroupText = cleanLearningOutcomeText(
          ls.adjustedContent || '',
          undefined,
          subject
        );

        // Ánh xạ ngữ nghĩa chuẩn xác từng mệnh đề YCCĐ về đúng từng bài học trong cụm
        const alignedGroupOutcomes = assignGroupOutcomesToLessons(
          individualLessons,
          rawCleanedGroupText,
          allSubjectClausesPool,
          subject
        );

        for (let itemIdx = 0; itemIdx < individualLessons.length; itemIdx++) {
          const item = individualLessons[itemIdx];
          const dedupKey = `${sem}__${resolvedChapter.chapterCode}__${resolvedChapter.chapterTitle}__${item.lessonName}`;
          if (seenLessonKey.has(dedupKey)) continue;
          seenLessonKey.add(dedupKey);

          // Chỉ khớp exact normalized lessonName với topic.learningOutcomes (tuyệt đối không fallback chéo sang bài khác!)
          const normItemName = normalizeLessonTitleForExactMatch(item.lessonName);
          const matchingLo = topic.learningOutcomes.find(
            (lo) =>
              lo.lessonName &&
              normalizeLessonTitleForExactMatch(lo.lessonName) === normItemName
          );

          const alignedText = (alignedGroupOutcomes[itemIdx] || '').trim();
          const rawTextForThisLesson =
            alignedText ||
            (matchingLo?.description
              ? cleanLearningOutcomeText(
                  matchingLo.description,
                  item.lessonName,
                  subject
                )
              : '') ||
            buildLessonFallbackOutcome(item.lessonName, subject);

          const outcomesList = splitLessonOutcomes(
            rawTextForThisLesson,
            item.lessonName,
            subject
          );

          extracted.push({
            id: `${topic.id}-sel-${globalLessonIdx}`,
            semester: sem,
            lessonName: item.lessonName,
            periodsCount: item.periodsCount,
            chapterCode: resolvedChapter.chapterCode,
            chapterTitle: resolvedChapter.chapterTitle,
            learningOutcomeCode:
              matchingLo?.code ||
              `${resolvedChapter.chapterCode}-B${globalLessonIdx}`,
            learningOutcomeText: outcomesList.join('\n'),
            outcomesList,
          });
          globalLessonIdx++;
        }
      });
    } else {
      topic.learningOutcomes.forEach((lo, idx) => {
        const cleanName = (lo.lessonName || topic.topicTitle)
          .replace(/\s*\(\d+\s*tiết[^)]*\)\s*$/i, '')
          .trim();
        const parsedPeriods = lo.duration
          ? parseInt(lo.duration, 10) || 2
          : 2;
        const resolvedChapter =
          splitChapters[Math.min(idx, splitChapters.length - 1)] ||
          splitChapters[0];
        const outcomesList = splitLessonOutcomes(
          lo.description,
          cleanName,
          subject
        );
        extracted.push({
          id: `${topic.id}-lo-${idx + 1}`,
          semester: sem,
          lessonName: cleanName,
          periodsCount: parsedPeriods,
          chapterCode: resolvedChapter.chapterCode,
          chapterTitle: resolvedChapter.chapterTitle,
          learningOutcomeCode: lo.code,
          learningOutcomeText: outcomesList.join('\n'),
          outcomesList,
        });
      });
    }
  });

  return extracted;
}

/**
 * Nhóm danh sách bài học theo từng Chủ đề / Chương đơn lẻ (Mỗi nhóm = 1 Chủ đề / Chương duy nhất).
 */
export function groupLessonsByChapter(
  lessons: SelectableMatrixLesson[]
): MatrixChapterGroup[] {
  const map = new Map<string, MatrixChapterGroup>();

  for (const ls of lessons) {
    const key = `${ls.semester}__${ls.chapterCode.trim().toLowerCase()}__${ls.chapterTitle.trim().toLowerCase()}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        chapterKey: key,
        semester: ls.semester,
        chapterCode: ls.chapterCode,
        chapterTitle: ls.chapterTitle,
        totalPeriods: ls.periodsCount,
        lessons: [ls],
      });
    } else {
      existing.lessons.push(ls);
      existing.totalPeriods += ls.periodsCount;
    }
  }

  return Array.from(map.values());
}

export interface SpecificationSingleOutcomeRow<
  T extends MatrixRowLessonItem = MatrixRowLessonItem
> {
  item: T;
  lessonKey: string;
  lessonName: string;
  periodsCount: number;
  outcomeText: string;
  outcomeCode: string;
  isFirstInLesson: boolean;
  lessonRowSpan: number;
  outcomeIndexInLesson: number;
  totalOutcomesInLesson: number;
  isSubSplitLine: boolean;
}

/**
 * Chuẩn hóa danh sách dòng Bản đặc tả Đề kiểm tra:
 * 1) Gom liền kề tất cả các YCCĐ thuộc cùng một tên bài học (giữ đúng thứ tự bài xuất hiện).
 * 2) Bảo đảm MỖI DÒNG chỉ chứa ĐÚNG MỘT Yêu cầu cần đạt đơn lẻ (nếu một mục chứa nhiều dòng `\n` hoặc nhiều YCCĐ gộp -> tách thành từng dòng riêng).
 * 3) Tính sẵn `isFirstInLesson` và `lessonRowSpan` để các bảng Bản đặc tả (A4, Word, DOCX, Hồ sơ) gộp ô Tên bài học gọn gàng trong khi mỗi dòng viết 1 YCCĐ về đúng tên bài học tương ứng.
 */
export function buildSingleOutcomeSpecificationRows<
  T extends MatrixRowLessonItem
>(items: T[], subject?: string): Array<SpecificationSingleOutcomeRow<T>> {
  if (!items || items.length === 0) return [];

  // Bước 1: Tách mọi mục còn chứa nhiều dòng YCCĐ (\n hoặc ;) thành từng dòng YCCĐ đơn lẻ
  const atomicEntries: Array<{
    item: T;
    lessonKey: string;
    lessonName: string;
    periodsCount: number;
    outcomeText: string;
    outcomeCode: string;
    isSubSplitLine: boolean;
  }> = [];

  for (const li of items) {
    const cleanLessonName = (li.lessonName || '').trim().replace(/\s+/g, ' ');
    const lessonKey = cleanLessonName.toLowerCase() || (li.lessonId || li.id).toLowerCase();
    const cleaned = cleanLearningOutcomeText(
      li.learningOutcomeText || '',
      cleanLessonName,
      subject
    );

    // Nếu ô YCCĐ có nhiều dòng xuống hàng (\n) hoặc nhiều mệnh đề ngăn cách bằng `;` -> tách từng dòng 1 YCCĐ
    const explicitLines = cleaned
      .split(/\r?\n+|;\s*/)
      .map((s) => s.replace(/^[-•+*]+\s*/, '').trim())
      .filter((s) => s.length >= 6);

    const lines =
      explicitLines.length > 0
        ? explicitLines.map((ln) => {
            const cap = ln.charAt(0).toUpperCase() + ln.slice(1);
            return cap.endsWith('.') ? cap : `${cap}.`;
          })
        : [
            buildLessonFallbackOutcomes(cleanLessonName, subject)[0] ||
              `Trình bày được nội dung kiến thức trọng tâm về ${cleanLessonName}.`,
          ];

    lines.forEach((lineText, idx) => {
      atomicEntries.push({
        item: li,
        lessonKey,
        lessonName: cleanLessonName || li.lessonName,
        periodsCount: li.periodsCount || 1,
        outcomeText: lineText,
        outcomeCode:
          lines.length > 1 && li.learningOutcomeCode
            ? `${li.learningOutcomeCode}.${idx + 1}`
            : li.learningOutcomeCode || '',
        isSubSplitLine: idx > 0,
      });
    });
  }

  // Bước 2: Gom các dòng YCCĐ có cùng tên bài học nằm liền kề nhau theo thứ tự bài học đầu tiên xuất hiện
  const lessonOrder: string[] = [];
  const grouped = new Map<string, typeof atomicEntries>();
  for (const entry of atomicEntries) {
    const bucket = grouped.get(entry.lessonKey);
    if (!bucket) {
      lessonOrder.push(entry.lessonKey);
      grouped.set(entry.lessonKey, [entry]);
    } else {
      bucket.push(entry);
    }
  }

  // Bước 3: Xuất danh sách phẳng kèm metadata rowSpan & chỉ số YCCĐ trong từng bài
  const result: Array<SpecificationSingleOutcomeRow<T>> = [];
  for (const key of lessonOrder) {
    const bucket = grouped.get(key) || [];
    const total = bucket.length;
    bucket.forEach((entry, idx) => {
      result.push({
        ...entry,
        isFirstInLesson: idx === 0,
        lessonRowSpan: idx === 0 ? total : 0,
        outcomeIndexInLesson: idx + 1,
        totalOutcomesInLesson: total,
      });
    });
  }

  return result;
}

const Question = require('../models/Question');
const KnowledgeComponent = require('../models/KnowledgeComponent');
const Transaction = require('../models/Transaction');
const natural = require('natural');
const tokenizer = new natural.WordTokenizer();

class ChatbotController {
    // Hàm phân tích ngữ cảnh tin nhắn
    analyzeMessageContext(message) {
        const tokens = tokenizer.tokenize(message.toLowerCase());
        
        // Phân loại ngữ cảnh dựa trên từ khóa
        const context = {
            type: 'general',
            kcId: null,
            intent: 'unknown'
        };

        // Phân tích ý định
        if (tokens.includes('học') || tokens.includes('luyện') || tokens.includes('ôn')) {
            context.intent = 'study';
        } else if (tokens.includes('kết') || tokens.includes('điểm') || tokens.includes('thành')) {
            context.intent = 'performance';
        } else if (tokens.includes('yếu') || tokens.includes('khó') || tokens.includes('không')) {
            context.intent = 'weakness';
        }

        // Phân tích KC được đề cập
        const kcPattern = /kc\s*(\d+)/i;
        const kcMatch = message.match(kcPattern);
        if (kcMatch) {
            context.kcId = parseInt(kcMatch[1]);
        }

        return context;
    }

    // Hàm lấy dữ liệu học tập của học viên
    async getStudentData(studentId) {
        try {
            // Lấy performance data
            const transactions = await Transaction.find({ user_id: studentId })
                .sort({ timestamp: -1 });

            // Lấy danh sách question_id duy nhất
            const questionIds = [...new Set(transactions.map(t => t.question_id))];
            const questions = await Question.find({ id: { $in: questionIds } });
            
            // Tạo map questionId -> kcs
            const questionKcMap = {};
            questions.forEach(q => {
                questionKcMap[q.id] = q.kcs || [];
            });

            // Tính toán performance cho từng KC
            const kcPerformance = {};
            transactions.forEach(t => {
                const kcs = questionKcMap[t.question_id] || [];
                kcs.forEach(kc => {
                    if (!kcPerformance[kc]) {
                        kcPerformance[kc] = { total: 0, correct: 0 };
                    }
                    kcPerformance[kc].total++;
                    if (t.correct) kcPerformance[kc].correct++;
                });
            });

            // Lấy KC yếu
            const weakKCs = Object.entries(kcPerformance)
                .filter(([_, stat]) => stat.total > 0 && stat.correct / stat.total < 0.6)
                .map(([kc, stat]) => ({
                    kc_id: kc,
                    correct: stat.correct,
                    total: stat.total,
                    ratio: stat.correct / stat.total
                }));

            return {
                transactions,
                kcPerformance,
                weakKCs,
                totalQuestions: transactions.length,
                correctAnswers: transactions.filter(t => t.correct).length
            };
        } catch (error) {
            console.error('Error getting student data:', error);
            throw error;
        }
    }

    // Hàm tạo phản hồi cá nhân hóa
    generatePersonalizedResponse(context, studentData) {
        const { type, kcId, intent } = context;
        const { kcPerformance, weakKCs, totalQuestions, correctAnswers } = studentData;

        // Templates cho các loại phản hồi
        const templates = {
            study: {
                general: "Bạn muốn học về chủ đề nào? Tôi có thể giúp bạn tìm các bài tập phù hợp.",
                withKc: "Tôi sẽ giúp bạn luyện tập về KC {kcId}. Bạn muốn bắt đầu với bài tập nào?"
            },
            performance: {
                general: `Tổng số câu hỏi đã làm: ${totalQuestions}. Số câu đúng: ${correctAnswers}. Tỷ lệ đúng: ${((correctAnswers/totalQuestions)*100).toFixed(1)}%`,
                withKc: kcId && kcPerformance[kcId] ? 
                    `KC ${kcId}: ${kcPerformance[kcId].correct}/${kcPerformance[kcId].total} câu đúng (${((kcPerformance[kcId].correct/kcPerformance[kcId].total)*100).toFixed(1)}%)` :
                    "Không tìm thấy dữ liệu cho KC này."
            },
            weakness: {
                general: weakKCs.length > 0 ?
                    `Các KC bạn cần cải thiện: ${weakKCs.map(kc => `KC ${kc.kc_id} (${(kc.ratio*100).toFixed(1)}%)`).join(', ')}` :
                    "Bạn đang học tốt! Không có KC nào cần cải thiện.",
                withKc: kcId && kcPerformance[kcId] ?
                    `KC ${kcId}: ${kcPerformance[kcId].correct}/${kcPerformance[kcId].total} câu đúng. ${kcPerformance[kcId].correct/kcPerformance[kcId].total < 0.6 ? 'Bạn cần luyện tập thêm về KC này.' : 'Bạn đang làm tốt với KC này!'}` :
                    "Không tìm thấy dữ liệu cho KC này."
            }
        };

        // Chọn template phù hợp
        const template = templates[intent]?.[kcId ? 'withKc' : 'general'] || 
                        "Tôi có thể giúp gì cho bạn? Bạn có thể hỏi về kết quả học tập, các KC yếu, hoặc yêu cầu bài tập luyện tập.";

        return template;
    }

    // Hàm xử lý tin nhắn từ học viên
    async handleMessage(req, res) {
        try {
            const { studentId, message } = req.body;

            if (!studentId || !message) {
                return res.status(400).json({ 
                    error: 'Missing required fields',
                    message: 'studentId and message are required'
                });
            }

            // Phân tích ngữ cảnh tin nhắn
            const context = this.analyzeMessageContext(message);

            // Lấy dữ liệu học tập của học viên
            const studentData = await this.getStudentData(studentId);

            // Tạo phản hồi cá nhân hóa
            const response = this.generatePersonalizedResponse(context, studentData);

            res.json({ 
                response,
                context,
                studentData: {
                    totalQuestions: studentData.totalQuestions,
                    correctAnswers: studentData.correctAnswers,
                    weakKCs: studentData.weakKCs
                }
            });
        } catch (error) {
            console.error('Error handling message:', error);
            res.status(500).json({ 
                error: 'Internal server error',
                message: error.message 
            });
        }
    }
}

module.exports = new ChatbotController(); 
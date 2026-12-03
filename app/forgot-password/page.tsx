'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [resetDone, setResetDone] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(data.message || 'Đã gửi mã xác nhận về email của bạn!');
        setStep('reset');
      } else {
        setError(data.message || 'Không thể gửi mã xác nhận!');
      }
    } catch (err) {
      console.error('Lỗi gửi mã:', err);
      setError('Đã xảy ra lỗi hệ thống, vui lòng thử lại sau!');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp!');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(data.message || 'Đặt lại mật khẩu thành công!');
        setResetDone(true);
      } else {
        setError(data.message || 'Đặt lại mật khẩu thất bại!');
      }
    } catch (err) {
      console.error('Lỗi đặt lại mật khẩu:', err);
      setError('Đã xảy ra lỗi hệ thống, vui lòng thử lại sau!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black p-4 text-white">
      <div className="w-full max-w-md rounded-xl border border-gray-800 bg-zinc-900 p-8 shadow-2xl">
        <h2 className="text-center text-2xl font-bold">Quên mật khẩu</h2>
        <p className="mt-1 text-center text-sm text-gray-400">
          {step === 'request'
            ? 'Nhập email đã đăng ký để nhận mã xác nhận'
            : 'Nhập mã 6 số vừa gửi về email và đặt mật khẩu mới'}
        </p>

        {error && (
          <div className="mt-4 rounded border border-red-500/20 bg-red-500/10 p-3 text-center text-sm text-red-400">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-4 rounded border border-green-500/20 bg-green-500/10 p-3 text-center text-sm text-green-400">
            {success}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleSendCode} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300">Email</label>
              <input
                type="email"
                name="email"
                required
                placeholder="example@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black p-3 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 text-center font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Đang gửi mã...' : 'Gửi mã đặt lại mật khẩu'}
            </button>

            <p className="rounded-lg border border-gray-800 bg-black/50 p-3 text-center text-xs text-gray-400">
              Tài khoản chưa đăng ký email vui lòng liên hệ trực tiếp với shop để được hỗ trợ đặt lại mật khẩu.
            </p>
          </form>
        ) : resetDone ? (
          <div className="mt-6 space-y-4">
            <Link
              href="/login"
              className="block w-full rounded-lg bg-blue-600 py-3 text-center font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Đi đến trang đăng nhập
            </Link>
          </div>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300">Email nhận mã</label>
              <input
                type="email"
                value={email}
                disabled
                className="mt-1 w-full rounded-lg border border-gray-800 bg-zinc-950 p-3 text-gray-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300">Mã xác nhận (6 số)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black p-3 tracking-widest text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300">Mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Ít nhất 6 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black p-3 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300">Nhập lại mật khẩu mới</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-700 bg-black p-3 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 text-center font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('request');
                setCode('');
                setError('');
                setSuccess('');
              }}
              className="w-full text-center text-xs text-gray-400 hover:text-white"
            >
              Nhập lại email khác hoặc gửi lại mã
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-400">
          Nhớ mật khẩu?{' '}
          <Link href="/login" className="text-blue-500 hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
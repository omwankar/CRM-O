ALTER TABLE public.enquiry_agent_sends
  ADD COLUMN IF NOT EXISTS rate_screenshot_url TEXT;

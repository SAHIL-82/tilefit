# Build: finch build --platform linux/amd64 -t tilefit-sim lambda/
# Tests: finch run --rm --platform linux/amd64 --entrypoint python tilefit-sim test_kernel.py
FROM --platform=linux/amd64 public.ecr.aws/lambda/python:3.12

ENV NEURON_PLATFORM_TARGET_OVERRIDE=trn2 \
    NEURON_LOGICAL_NC_CONFIG=1 \
    NKI_PRECISE_FP=1

COPY requirements.txt ${LAMBDA_TASK_ROOT}/
RUN pip install --no-cache-dir -r requirements.txt

# Build the fixed inputs and the NumPy reference now, so no request pays for it.
COPY kernel.py ${LAMBDA_TASK_ROOT}/
RUN python -c "import kernel; kernel.write_reference()"

COPY handler.py test_kernel.py record_results.py ${LAMBDA_TASK_ROOT}/

# The base image's entrypoint runs the Lambda runtime and calls this handler.
CMD ["handler.lambda_handler"]
